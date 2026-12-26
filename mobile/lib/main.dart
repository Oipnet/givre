import 'package:flutter/widgets.dart';

import 'app.dart';
import 'config.dart';
import 'data/givre_api.dart';
import 'data/session_repository.dart';
import 'data/session_store.dart';
import 'data/stock_repository.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();

  // Chaque couche reçoit celle du dessous : les tests en remplacent une sans toucher aux autres.
  final api = GivreApi(givreUrl, const SecureSessionStore());
  final sessions = SessionRepository(api)..restore();
  runApp(GivreApp(sessions: sessions, stocks: StockRepository(api, sessions)));
}
