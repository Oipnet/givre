import 'package:flutter_test/flutter_test.dart';
import 'package:givre/data/session_store.dart';
import 'package:integration_test/integration_test.dart';

/// Joué sur un téléphone ou un simulateur : le trousseau n'existe que là.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('garde la session dans le trousseau, puis l’efface', (_) async {
    const session = {'givre_refresh': 'renouvellement'};

    await const SecureSessionStore().write(session);
    expect(await const SecureSessionStore().read(), session);

    await const SecureSessionStore().write({});
    expect(await const SecureSessionStore().read(), isEmpty);
  });
}
