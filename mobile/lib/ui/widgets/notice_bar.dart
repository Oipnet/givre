import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// Un message et ce qu'on peut y faire.
class Notice {
  const Notice(this.text, {required this.action, required this.onAction});

  final String text;
  final String action;
  final VoidCallback onAction;
}

/// Montre un [Notice] en bas de l'écran, près du pouce.
class NoticeBar extends StatefulWidget {
  /// Un nouveau message repart de zéro, même si son texte est identique.
  NoticeBar(this.notice) : super(key: ObjectKey(notice));

  final Notice notice;

  @override
  State<NoticeBar> createState() => _NoticeBarState();
}

class _NoticeBarState extends State<NoticeBar> {
  /// Le message peut couvrir le « −1 » qu'on vient de toucher : au début, il laisse passer un deuxième appui rapide.
  static const _delay = Duration(milliseconds: 600);

  bool _touchable = false;
  late final Timer _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer(_delay, () => setState(() => _touchable = true));
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = GivreColors.of(context);
    final Notice(:text, :action, :onAction) = widget.notice;

    return IgnorePointer(
      ignoring: !_touchable,
      child: Container(
        constraints: const BoxConstraints(minHeight: 68),
        padding: const EdgeInsets.fromLTRB(18, 6, 6, 6),
        decoration: BoxDecoration(
          color: colors.encre,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Row(
          spacing: 8,
          children: [
            Expanded(
              child: Semantics(
                liveRegion: true,
                child: Text(
                  text,
                  style: TextStyle(fontSize: 16, color: colors.fond),
                ),
              ),
            ),
            TextButton(
              onPressed: onAction,
              style: TextButton.styleFrom(
                minimumSize: const Size(64, 56),
                padding: const EdgeInsets.symmetric(horizontal: 18),
                backgroundColor: colors.fond,
                foregroundColor: colors.encre,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                textStyle: const TextStyle(
                  fontFamily: 'Lexend',
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
              child: Text(action),
            ),
          ],
        ),
      ),
    );
  }
}
