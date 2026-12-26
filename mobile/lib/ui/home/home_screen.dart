import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../domain/account.dart';
import '../theme.dart';
import '../widgets/frost_edge.dart';
import '../widgets/givre_button.dart';
import '../widgets/givre_error.dart';
import '../widgets/notice_bar.dart';
import 'compartment_card.dart';
import 'freezer_tabs.dart';
import 'home_view_model.dart';

/// Les congélateurs, comme si on ouvrait la porte : les tiroirs de celui de l'onglet choisi, et ce qu'ils contiennent.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.account, required this.viewModel});

  final Account account;
  final HomeViewModel viewModel;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  HomeViewModel get _viewModel => widget.viewModel;

  /// Un autre membre du foyer a pu ranger ou sortir un produit pendant que l'appli était en arrière-plan.
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: _viewModel.refresh);
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnnotatedRegion(
    value: SystemUiOverlayStyle.light,
    child: Scaffold(
      body: ListenableBuilder(
        listenable: _viewModel,
        builder: (context, _) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _header(context),
            Expanded(
              child: Stack(
                children: [
                  _list(context),
                  if (_viewModel.notice case final notice?)
                    Positioned(
                      left: 12,
                      right: 12,
                      bottom: 12 + MediaQuery.paddingOf(context).bottom,
                      child: NoticeBar(notice),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    ),
  );

  Widget _list(BuildContext context) => RefreshIndicator(
    onRefresh: _viewModel.refresh,
    child: ListView(
      // Même un contenu court se tire vers le bas pour être relu.
      physics: const AlwaysScrollableScrollPhysics(),
      // En bas, la place du message : il ne doit jamais cacher la fin de la liste.
      padding:
          const EdgeInsets.fromLTRB(16, 4, 16, 104) +
          EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom),
      children: [
        GivreError(_viewModel.message),
        ..._content(),
        const SizedBox(height: 24),
        ..._footer(context),
      ],
    ),
  );

  Widget _header(BuildContext context) => ColoredBox(
    color: GivreColors.of(context).entete,
    child: SafeArea(
      bottom: false,
      minimum: const EdgeInsets.only(top: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
            child: Semantics(
              header: true,
              child: const Text(
                'Givre',
                style: TextStyle(
                  fontSize: 30,
                  height: 1.25,
                  letterSpacing: -0.75,
                  fontWeight: FontWeight.w700,
                  color: GivreColors.enteteEncre,
                ),
              ),
            ),
          ),
          if (_viewModel.freezer case final chosen?)
            FreezerTabs(
              freezers: _viewModel.stock!.freezers,
              chosen: chosen,
              onChosen: _viewModel.choose,
            ),
          const FrostEdge(),
        ],
      ),
    ),
  );

  List<Widget> _content() {
    if (!_viewModel.loaded) {
      return [
        if (_viewModel.pending)
          const Padding(
            padding: EdgeInsets.all(48),
            child: Center(
              child: CircularProgressIndicator(
                semanticsLabel: 'Lecture du stock',
              ),
            ),
          )
        else
          GivreButton('Réessayer', onPressed: _viewModel.refresh),
      ];
    }

    final stock = _viewModel.stock;
    if (stock == null) {
      return const [
        _Note(
          'Vous n’avez pas encore de foyer. Créez-le sur le site de Givre, puis revenez ici.',
        ),
      ];
    }
    final freezer = _viewModel.freezer;
    if (freezer == null) {
      return const [
        _Note(
          'Votre foyer n’a pas de congélateur. Ajoutez-en un sur le site de Givre, puis revenez ici.',
        ),
      ];
    }
    return [
      for (final compartment in freezer.compartments)
        Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: CompartmentCard(
            compartment: compartment,
            lines: _viewModel.linesIn(compartment),
            onTakeOut: _viewModel.takeOut,
          ),
        ),
    ];
  }

  List<Widget> _footer(BuildContext context) => [
    Text(
      widget.account.email,
      textAlign: TextAlign.center,
      style: TextStyle(fontSize: 14, color: GivreColors.of(context).discret),
    ),
    GivreButton(
      'Se déconnecter',
      discreet: true,
      onPressed: _viewModel.pending ? null : _viewModel.signOut,
    ),
  ];
}

class _Note extends StatelessWidget {
  const _Note(this.text);

  final String text;

  @override
  Widget build(BuildContext context) =>
      Text(text, style: const TextStyle(fontSize: 18));
}
