import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;

import 'fake_server.dart';

/// Sortir et annuler, joués sur l'appli entière. Le faux serveur compte comme le vrai : un mouvement déjà reçu
/// n'est pas compté deux fois.
void main() {
  late Map<String, int> stock;
  late Map<String, Map<String, dynamic>> movements;
  late FakeServer server;

  Map<String, Object?> item(String name, int quantity) => {
    'id': name,
    'compartmentId': 'haut',
    'name': name,
    'frozenOn': '2026-12-01',
    'bestBefore': '2099-01-0${stock.keys.toList().indexOf(name) + 1}',
    'balance': quantity,
  };

  http.Response record(http.Request request) {
    final movement = jsonDecode(request.body) as Map<String, dynamic>;
    movements.putIfAbsent(movement['id'] as String, () {
      final name = movement['itemId'] as String;
      stock[name] = stock[name]! + (movement['quantity'] as int);
      return movement;
    });
    return http.Response('', 204);
  }

  http.Response lost(http.Request request) =>
      throw http.ClientException('coupé');

  setUp(() {
    stock = {'Soupe': 3, 'Pain': 1};
    movements = {};
    server = FakeServer({
      'GET /api/me': (_) => reply(FakeServer.account),
      'GET /api/households': (_) => reply([
        {'id': 'foyer', 'name': 'Maison'},
      ]),
      'GET /api/households/foyer/items': (_) => reply([
        for (final MapEntry(:key, :value) in stock.entries) item(key, value),
      ]),
      'GET /api/households/foyer/freezers': (_) => reply([
        {
          'id': 'cuisine',
          'name': 'Cuisine',
          'compartments': [
            {'id': 'haut', 'name': 'Tiroir 1 (haut)'},
          ],
        },
      ]),
      'POST /api/movements': record,
      'POST /api/auth/logout': (_) => http.Response('', 204),
    });
  });

  Finder minusOne(String name) => find.bySemanticsLabel('Sortir 1 $name');

  /// Touche « −1 » sans attendre la suite, comme deux appuis qui s'enchaînent.
  Future<void> takeOut(WidgetTester tester, String name) async {
    await tester.tap(minusOne(name));
    await tester.pump();
  }

  /// Le message laisse passer les appuis pendant ses premiers instants.
  Future<void> tapNotice(WidgetTester tester, String action) async {
    await tester.pump(const Duration(milliseconds: 600));
    await tester.tap(find.text(action));
    await tester.pumpAndSettle();
  }

  testWidgets(
    'deux appuis rapides sortent deux unités, « Annuler » les remet',
    (tester) async {
      await server.open(tester, signedIn: true);

      await takeOut(tester, 'Soupe');
      await takeOut(tester, 'Soupe');
      await tester.pumpAndSettle();
      expect(find.text('Soupe : il en reste 1'), findsOneWidget);
      expect(stock['Soupe'], 1);

      await tapNotice(tester, 'Annuler');
      expect(find.text('Annuler'), findsNothing);
      expect(find.text('3'), findsOneWidget);
      expect(stock['Soupe'], 3);
      expect(movements.values.map((movement) => movement['type']), [
        'exit',
        'exit',
        'correction',
        'correction',
      ]);
    },
  );

  testWidgets('le dernier garde sa ligne le temps d’annuler', (tester) async {
    await server.open(tester, signedIn: true);

    await takeOut(tester, 'Pain');
    // Un appui de trop ne sort rien.
    await takeOut(tester, 'Pain');
    await tester.pumpAndSettle();
    expect(find.text('Pain : c’était le dernier'), findsOneWidget);
    expect(find.text('0'), findsOneWidget);
    expect(stock['Pain'], 0);

    await tester.pump(const Duration(seconds: 6));
    expect(find.text('Annuler'), findsNothing);
    expect(find.text('Pain'), findsNothing);
  });

  testWidgets('l’écran change avant la réponse, et « Annuler » marche déjà', (
    tester,
  ) async {
    await server.open(tester, signedIn: true);
    final answer = Completer<void>();
    server.delay = answer.future;

    await takeOut(tester, 'Soupe');
    expect(find.text('2'), findsOneWidget);
    await tapNotice(tester, 'Annuler');
    expect(find.text('3'), findsOneWidget);

    answer.complete();
    await tester.pumpAndSettle();
    expect(movements, hasLength(2));
    expect(stock['Soupe'], 3);
  });

  testWidgets(
    'une sortie faite pendant une lecture n’est comptée qu’une fois',
    (tester) async {
      await server.open(tester, signedIn: true);
      final answer = Completer<void>();
      server.delay = answer.future;

      await tester.fling(find.text('Soupe'), const Offset(0, 400), 1000);
      await tester.pump(const Duration(seconds: 1));
      await takeOut(tester, 'Soupe');
      expect(movements, isEmpty);

      answer.complete();
      await tester.pumpAndSettle();
      expect(find.text('2'), findsOneWidget);
      expect(stock['Soupe'], 2);
    },
  );

  testWidgets('sans réponse, la sortie attend et repart sans compter double', (
    tester,
  ) async {
    await server.open(tester, signedIn: true);
    // Le pire cas : le serveur a enregistré la sortie, mais sa réponse s'est perdue.
    server.handlers['POST /api/movements'] = (request) {
      record(request);
      return lost(request);
    };

    await takeOut(tester, 'Soupe');
    await tester.pumpAndSettle();
    expect(find.text('2'), findsOneWidget);

    await tester.pump(const Duration(seconds: 6));
    expect(find.textContaining('Pas encore enregistré'), findsOneWidget);

    server.handlers['POST /api/movements'] = record;
    await tapNotice(tester, 'Réessayer');
    expect(find.textContaining('Pas encore enregistré'), findsNothing);
    expect(find.text('2'), findsOneWidget);
    expect(stock['Soupe'], 2);
  });

  testWidgets('la sortie suivante emporte celle qui attendait', (tester) async {
    await server.open(tester, signedIn: true);
    server.handlers['POST /api/movements'] = lost;
    await takeOut(tester, 'Soupe');
    await tester.pumpAndSettle();

    server.handlers['POST /api/movements'] = record;
    await takeOut(tester, 'Pain');
    await tester.pumpAndSettle();
    expect(stock, {'Soupe': 2, 'Pain': 0});
  });

  testWidgets('un refus se dit, et le stock est relu', (tester) async {
    await server.open(tester, signedIn: true);
    server.handlers['POST /api/movements'] = (_) =>
        refuse(404, 'Cet article n’existe plus.');
    stock['Soupe'] = 8;

    await takeOut(tester, 'Soupe');
    await tester.pumpAndSettle();
    expect(find.text('8'), findsOneWidget);

    await tester.pump(const Duration(seconds: 6));
    expect(find.textContaining('Cet article n’existe plus.'), findsOneWidget);
    await tapNotice(tester, 'Compris');
    expect(find.textContaining('refusé'), findsNothing);
  });

  testWidgets('on ne se déconnecte pas tant qu’une sortie attend', (
    tester,
  ) async {
    await server.open(tester, signedIn: true);
    server.handlers['POST /api/movements'] = lost;
    await takeOut(tester, 'Soupe');
    await tester.pumpAndSettle();
    await tester.pump(const Duration(seconds: 6));

    await tap(tester, 'Se déconnecter');
    expect(find.text('Soupe'), findsOneWidget);

    server.handlers['POST /api/movements'] = record;
    await tap(tester, 'Se déconnecter');
    expect(find.text('Recevoir un lien de connexion'), findsOneWidget);
    expect(stock['Soupe'], 2);
  });

  testWidgets(
    '« −1 » a un nom pour les lecteurs d’écran, et le message aussi',
    (tester) async {
      final semantics = tester.ensureSemantics();
      await server.open(tester, signedIn: true);
      expect(
        tester.getSemantics(minusOne('Soupe')),
        isSemantics(isButton: true, isEnabled: true, hasTapAction: true),
      );
      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));

      await takeOut(tester, 'Soupe');
      await tester.pumpAndSettle();
      expect(
        tester.getSemantics(find.text('Soupe : il en reste 2')),
        isSemantics(isLiveRegion: true),
      );
      semantics.dispose();
    },
  );
}
