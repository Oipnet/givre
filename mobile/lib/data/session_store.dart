import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Garde les cookies de session d'une ouverture à l'autre. Une interface, pour que les tests s'en passent.
abstract interface class SessionStore {
  Future<Map<String, String>> read();

  Future<void> write(Map<String, String> cookies);
}

/// Trousseau de l'iPhone ou Keystore d'Android : un cookie de session vaut un mot de passe.
class SecureSessionStore implements SessionStore {
  const SecureSessionStore([this._storage = const FlutterSecureStorage()]);

  static const _key = 'session';

  final FlutterSecureStorage _storage;

  @override
  Future<Map<String, String>> read() async {
    final String? saved;
    try {
      saved = await _storage.read(key: _key);
    } on PlatformException {
      // Un téléphone restauré peut avoir perdu la clé de chiffrement : il suffit de se reconnecter.
      return {};
    }
    return saved == null
        ? {}
        : (jsonDecode(saved) as Map<String, dynamic>).cast<String, String>();
  }

  @override
  Future<void> write(Map<String, String> cookies) => cookies.isEmpty
      ? _storage.delete(key: _key)
      : _storage.write(key: _key, value: jsonEncode(cookies));
}
