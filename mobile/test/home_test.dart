import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

import 'fake_server.dart';

/// Parcours du stock, joués sur l'appli entière avec un faux serveur.
void main() {
  String inDays(int days) => DateTime.now()
      .toUtc()
      .add(Duration(days: days))
      .toIso8601String()
      .substring(0, 10);

  Map<String, Object?> item(String name, String place, int quantity) => {
    'id': name,
    'compartmentId': place,
    'name': name,
    'frozenOn': '2026-12-01',
    'bestBefore': inDays(400),
    'quantity': quantity,
    // Un champ que l'appli ne connaît pas encore ne doit pas la gêner.
    'nouveau': true,
  };

  late List<Map<String, Object?>> items;
  late FakeServer server;

  setUp(() {
    items = [item('Soupe', 'haut', 3), item('Glace', 'garage', 1)];
    server = FakeServer({
      'GET /api/me': (_) => reply(FakeServer.account),
      'GET /api/households': (_) => reply([
        {'id': 'foyer', 'name': 'Maison'},
      ]),
      'GET /api/households/foyer/items': (_) => reply(items),
      'GET /api/households/foyer/freezers': (_) => reply([
        {
          'id': 'cuisine',
          'name': 'Cuisine',
          'compartments': [
            {'id': 'haut', 'name': 'Tiroir 1 (haut)'},
            {'id': 'bas', 'name': 'Tiroir 2 (bas)'},
          ],
        },
        {
          'id': 'cave',
          'name': 'Garage',
          'compartments': [
            {'id': 'garage', 'name': 'Étagère'},
          ],
        },
      ]),
    });
  });

  testWidgets(
    'montre les tiroirs du premier congélateur, puis ceux de l’onglet choisi',
    (tester) async {
      await server.open(tester, signedIn: true);

      expect(find.text('Tiroir 1 (haut)'), findsOneWidget);
      expect(find.text('Soupe'), findsOneWidget);
      expect(find.text('3'), findsOneWidget);
      expect(find.text('C’est vide.'), findsOneWidget);
      expect(find.text('Glace'), findsNothing);

      await tap(tester, 'Garage');
      expect(find.text('Glace'), findsOneWidget);
      expect(find.text('Soupe'), findsNothing);
    },
  );

  testWidgets('tirer vers le bas relit le stock, et garde l’onglet', (
    tester,
  ) async {
    await server.open(tester, signedIn: true);
    await tap(tester, 'Garage');

    items = [item('Glace', 'garage', 7)];
    await tester.fling(find.text('Glace'), const Offset(0, 400), 1000);
    await tester.pumpAndSettle();

    expect(find.text('7'), findsOneWidget);
  });

  testWidgets('relit le stock quand l’appli revient au premier plan', (
    tester,
  ) async {
    await server.open(tester, signedIn: true);
    items = [item('Pain', 'haut', 1)];

    for (final state in [
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused,
      AppLifecycleState.hidden,
      AppLifecycleState.inactive,
      AppLifecycleState.resumed,
    ]) {
      tester.binding.handleAppLifecycleStateChanged(state);
    }
    await tester.pumpAndSettle();

    expect(find.text('Pain'), findsOneWidget);
  });

  testWidgets('en cas de panne, garde le stock déjà lu et le dit', (
    tester,
  ) async {
    await server.open(tester, signedIn: true);
    server.handlers['GET /api/households/foyer/items'] = (_) =>
        throw http.ClientException('coupé');

    await tester.fling(find.text('Soupe'), const Offset(0, 400), 1000);
    await tester.pumpAndSettle();

    expect(find.textContaining('Pas de réponse'), findsOneWidget);
    expect(find.text('Soupe'), findsOneWidget);
  });

  testWidgets(
    'sans stock, ne montre pas de tiroir vide et propose de réessayer',
    (tester) async {
      final working = server.handlers['GET /api/households']!;
      server.handlers['GET /api/households'] = (_) => refuse(503, 'Panne');
      await server.open(tester, signedIn: true);
      expect(find.text('Panne'), findsOneWidget);
      expect(find.text('C’est vide.'), findsNothing);

      server.handlers['GET /api/households'] = working;
      await tap(tester, 'Réessayer');
      expect(find.text('Soupe'), findsOneWidget);
      expect(find.text('Panne'), findsNothing);
    },
  );

  testWidgets('une session refusée en cours de route ouvre la connexion', (
    tester,
  ) async {
    await server.open(tester, signedIn: true);
    server.handlers['GET /api/households'] = (_) => refuse(401, 'Expirée');

    await tester.fling(find.text('Soupe'), const Offset(0, 400), 1000);
    await tester.pumpAndSettle();

    expect(find.text('Recevoir un lien de connexion'), findsOneWidget);
  });

  testWidgets('sans foyer ni congélateur, dit où en créer', (tester) async {
    server.handlers['GET /api/households/foyer/freezers'] = (_) => reply([]);
    await server.open(tester, signedIn: true);
    expect(find.textContaining('pas de congélateur'), findsOneWidget);

    server.handlers['GET /api/households'] = (_) => reply([]);
    await tester.fling(
      find.textContaining('pas de congélateur'),
      const Offset(0, 400),
      1000,
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('pas encore de foyer'), findsOneWidget);
  });
}
