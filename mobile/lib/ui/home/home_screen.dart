import 'package:material_ui/material_ui.dart';

import '../../domain/account.dart';
import '../theme.dart';
import '../widgets/givre_button.dart';
import '../widgets/givre_error.dart';
import 'home_view_model.dart';

/// Accueil provisoire : il montre que la connexion marche, en attendant le stock.
class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key, required this.account, required this.viewModel});

  final Account account;
  final HomeViewModel viewModel;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      backgroundColor: GivreColors.of(context).entete,
      foregroundColor: GivreColors.enteteEncre,
      title: const Text('Givre'),
    ),
    body: SafeArea(
      child: ListenableBuilder(
        listenable: viewModel,
        builder: (context, _) => ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Text(
              'Bonjour ${account.firstName}',
              style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 8),
            Text(
              'Votre compte : ${account.email}. Le stock arrive à la prochaine étape.',
              style: const TextStyle(fontSize: 18),
            ),
            const SizedBox(height: 20),
            GivreError(viewModel.message),
            GivreButton(
              'Se déconnecter',
              discreet: true,
              onPressed: viewModel.pending ? null : viewModel.signOut,
            ),
          ],
        ),
      ),
    ),
  );
}
