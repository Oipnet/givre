import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import '../widgets/cover_screen.dart';
import '../widgets/givre_button.dart';
import '../widgets/givre_error.dart';
import '../widgets/givre_field.dart';
import 'login_view_model.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.viewModel});

  final LoginViewModel viewModel;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

/// Garde le texte des champs. Tout le reste est dans le [LoginViewModel].
class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _link = TextEditingController();

  LoginViewModel get _viewModel => widget.viewModel;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _link.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: _viewModel,
    builder: (context, _) => CoverScreen(
      compact: _viewModel.step == LoginStep.linkSent,
      children: switch (_viewModel.step) {
        LoginStep.askLink => _askLink(),
        LoginStep.password => _askPassword(),
        LoginStep.linkSent => _linkSent(context),
      },
    ),
  );

  List<Widget> _askLink() {
    void send() => _viewModel.askLink(_email.text.trim());

    return [
      _emailField(onSubmitted: send),
      const SizedBox(height: 20),
      GivreError(_viewModel.message),
      GivreButton(
        'Recevoir un lien de connexion',
        onPressed: _unlessPending(send),
      ),
      GivreButton(
        'Utiliser un mot de passe',
        discreet: true,
        onPressed: _unlessPending(() => _viewModel.show(LoginStep.password)),
      ),
    ];
  }

  List<Widget> _askPassword() {
    void send() => _viewModel.signIn(_email.text.trim(), _password.text);

    return [
      // Un gestionnaire de mots de passe remplit les deux champs ensemble.
      AutofillGroup(
        child: Column(
          spacing: 20,
          children: [
            _emailField(),
            GivreField(
              label: 'Votre mot de passe',
              controller: _password,
              obscure: true,
              autofillHints: const [AutofillHints.password],
              error: _viewModel.fieldError('password'),
              onSubmitted: send,
            ),
          ],
        ),
      ),
      const SizedBox(height: 20),
      GivreError(_viewModel.message),
      GivreButton('Se connecter', onPressed: _unlessPending(send)),
      GivreButton(
        'Recevoir un lien par email',
        discreet: true,
        onPressed: _unlessPending(() => _viewModel.show(LoginStep.askLink)),
      ),
    ];
  }

  List<Widget> _linkSent(BuildContext context) {
    final colors = GivreColors.of(context);
    void open() => _viewModel.openPastedLink(_link.text);

    return [
      Semantics(
        liveRegion: true,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: colors.tiroir,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 8,
              children: [
                const Text(
                  'Regardez vos emails',
                  style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
                ),
                Text(
                  'Un message est parti à ${_viewModel.sentTo}. '
                  'Le lien qu’il contient sert une seule fois et expire dans 15 minutes.',
                  style: const TextStyle(fontSize: 18),
                ),
              ],
            ),
          ),
        ),
      ),
      const SizedBox(height: 20),
      GivreField(
        label: 'Lien reçu',
        help: 'Dans l’email, appuyez longtemps sur le lien pour le copier, puis collez-le ici.',
        controller: _link,
        keyboardType: TextInputType.url,
        error: _viewModel.fieldError('token'),
        onSubmitted: open,
      ),
      const SizedBox(height: 20),
      GivreError(_viewModel.message),
      GivreButton('Se connecter', onPressed: _unlessPending(open)),
      GivreButton(
        'Corriger l’adresse ou recommencer',
        discreet: true,
        onPressed: _unlessPending(() => _viewModel.show(LoginStep.askLink)),
      ),
    ];
  }

  Widget _emailField({VoidCallback? onSubmitted}) => GivreField(
    label: 'Votre email',
    controller: _email,
    keyboardType: TextInputType.emailAddress,
    autofillHints: const [AutofillHints.username, AutofillHints.email],
    error: _viewModel.fieldError('email'),
    onSubmitted: onSubmitted,
  );

  VoidCallback? _unlessPending(VoidCallback action) =>
      _viewModel.pending ? null : action;
}
