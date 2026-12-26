import 'package:material_ui/material_ui.dart';

import 'data/session_repository.dart';
import 'data/stock_repository.dart';
import 'domain/session.dart';
import 'ui/home/home_screen.dart';
import 'ui/home/home_view_model.dart';
import 'ui/login/login_screen.dart';
import 'ui/login/login_view_model.dart';
import 'ui/theme.dart';
import 'ui/widgets/cover_screen.dart';
import 'ui/widgets/givre_button.dart';
import 'ui/widgets/givre_error.dart';
import 'ui/widgets/with_view_model.dart';

class GivreApp extends StatelessWidget {
  const GivreApp({super.key, required this.sessions, required this.stocks});

  final SessionRepository sessions;
  final StockRepository stocks;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Givre',
    debugShowCheckedModeBanner: false,
    theme: givreTheme(GivreColors.clair, Brightness.light),
    darkTheme: givreTheme(GivreColors.sombre, Brightness.dark),
    // Givre n'existe qu'en français : les menus « Copier » et « Coller » aussi.
    locale: const Locale('fr'),
    supportedLocales: const [Locale('fr')],
    localizationsDelegates: GlobalMaterialLocalizations.delegates,
    home: ListenableBuilder(
      listenable: sessions,
      builder: (context, _) => _screen(sessions.session),
    ),
  );

  /// L'écran découle de la session : se connecter ou se déconnecter suffit à en changer.
  Widget _screen(Session session) => switch (session) {
    SessionLoading() => const CoverScreen(children: []),
    SessionUnverified(:final reason) => CoverScreen(
      children: [
        GivreError(reason),
        GivreButton('Réessayer', onPressed: sessions.restore),
      ],
    ),
    SignedOut() => WithViewModel(
      create: () => LoginViewModel(sessions),
      builder: (viewModel) => LoginScreen(viewModel: viewModel),
    ),
    SignedIn(:final account) => WithViewModel(
      create: () => HomeViewModel(sessions, stocks)..refresh(),
      builder: (viewModel) =>
          HomeScreen(account: account, viewModel: viewModel),
    ),
  };
}
