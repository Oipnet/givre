import 'package:flutter_test/flutter_test.dart';
import 'package:givre/domain/item.dart';
import 'package:givre/domain/movement.dart';
import 'package:givre/domain/uuid.dart';

void main() {
  test('un identifiant est un UUID v7, et suit l’ordre de création', () async {
    final first = uuidV7();
    await Future<void>.delayed(const Duration(milliseconds: 2));
    final second = uuidV7();

    expect(
      first,
      matches(
        RegExp(
          r'^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
        ),
      ),
    );
    expect(first.compareTo(second), isNegative);
  });

  test(
    'annuler une sortie est une correction, avec son propre identifiant',
    () {
      const lot = Item(
        id: 'lot',
        compartmentId: 'haut',
        name: 'Pain',
        frozenOn: '2026-12-01',
        bestBefore: '2027-01-03',
        balance: 2,
      );
      final exit = Movement.exit(lot);
      final undo = exit.undo();

      expect((exit.itemId, exit.type, exit.quantity), ('lot', 'exit', -1));
      expect((undo.itemId, undo.type, undo.quantity), ('lot', 'correction', 1));
      expect(undo.id, isNot(exit.id));
    },
  );
}
