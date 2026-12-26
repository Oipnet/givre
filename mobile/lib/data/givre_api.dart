import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import 'givre_exception.dart';
import 'session_store.dart';

/// Appelle les routes `/api/…` du serveur Nuxt, comme le fait le site.
///
/// La session tient dans deux cookies, que ce serveur pose et renouvelle seul. Un navigateur les garde lui-même ;
/// ici, il faut les relire dans chaque réponse et les renvoyer à chaque demande.
class GivreApi {
  GivreApi(
    this._url,
    this._store, {
    http.Client? client,
    this.timeout = const Duration(seconds: 15),
  }) : _client = client ?? http.Client();

  final Uri _url;
  final SessionStore _store;
  final http.Client _client;
  final Duration timeout;

  /// Prévenu quand le serveur n'accepte plus la session, quelle que soit la demande.
  void Function()? onSessionRefused;

  /// Copie en mémoire de ce que garde [_store], lue une seule fois.
  late final Future<Map<String, String>> _cookies = _store.read();

  Future<bool> hasSession() async => (await _cookies).isNotEmpty;

  /// Rend le corps de la réponse, ou `null` si elle est vide. Échoue avec une [GivreException].
  Future<Object?> get(String path) => _send('GET', path);

  Future<Object?> post(String path, [Map<String, Object?>? body]) =>
      _send('POST', path, body);

  Future<Object?> _send(
    String method,
    String path, [
    Map<String, Object?>? body,
  ]) async {
    final cookies = await _cookies;
    final request = http.Request(method, _url.resolve(path))
      // Une redirection emporterait les cookies vers une adresse que nous n'avons pas choisie.
      ..followRedirects = false
      ..headers.addAll({
        'accept': 'application/json',
        // Le serveur refuse une modification demandée par un autre site (server/middleware/same-origin.ts).
        'origin': _url.origin,
        if (cookies.isNotEmpty)
          'cookie': cookies.entries
              .map((cookie) => '${cookie.key}=${cookie.value}')
              .join('; '),
      });
    if (body != null) {
      request
        ..headers['content-type'] = 'application/json'
        ..body = jsonEncode(body);
    }

    final http.Response response;
    try {
      response = await _client
          .send(request)
          .then(http.Response.fromStream)
          .timeout(timeout);
    } on TimeoutException {
      throw const NoAnswer();
    } on IOException {
      throw const NoAnswer();
    } on http.ClientException {
      throw const NoAnswer();
    }

    final signedIn = cookies.isNotEmpty;
    await _keepCookies(response);
    if (response.statusCode == 401 && signedIn) {
      onSessionRefused?.call();
    }
    return _read(response);
  }

  Future<void> _keepCookies(http.Response response) async {
    final received = response.headersSplitValues['set-cookie'];
    if (received == null) return;

    final cookies = await _cookies;
    for (final cookie in received.map(Cookie.fromSetCookieValue)) {
      // Une durée nulle est la façon d'effacer un cookie. Les autres durées sont vérifiées par le serveur.
      if (cookie.maxAge == 0) {
        cookies.remove(cookie.name);
      } else {
        cookies[cookie.name] = cookie.value;
      }
    }
    await _store.write(cookies);
  }

  Object? _read(http.Response response) {
    final Object? json;
    try {
      final body = utf8.decode(response.bodyBytes);
      json = body.isEmpty ? null : jsonDecode(body);
    } on FormatException {
      throw const NoAnswer();
    }
    if (response.statusCode >= 300) {
      throw Refused.fromJson(response.statusCode, json);
    }
    return json;
  }
}
