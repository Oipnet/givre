import 'package:flutter/widgets.dart';

/// Crée le view model d'un écran quand il s'ouvre, et le libère quand il se ferme.
class WithViewModel<T extends ChangeNotifier> extends StatefulWidget {
  const WithViewModel({super.key, required this.create, required this.builder});

  final ValueGetter<T> create;
  final Widget Function(T viewModel) builder;

  @override
  State<WithViewModel<T>> createState() => _WithViewModelState<T>();
}

class _WithViewModelState<T extends ChangeNotifier>
    extends State<WithViewModel<T>> {
  late final T _viewModel = widget.create();

  @override
  void dispose() {
    _viewModel.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.builder(_viewModel);
}
