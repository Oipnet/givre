import 'package:flutter_test/flutter_test.dart';
import 'package:givre/domain/deadline.dart';
import 'package:givre/domain/freezer.dart';
import 'package:givre/domain/item.dart';
import 'package:givre/domain/movement.dart';
import 'package:givre/domain/stock.dart';

/// Les mêmes exemples que `front/tests/lib/stock.test.ts` : les deux applis doivent montrer la même chose.
void main() {
  group('deadline', () {
    for (final (bestBefore, freshness, text) in [
      ('2025-12-24', Freshness.over, 'Dépassé de 365 j'),
      ('2026-12-23', Freshness.over, 'Dépassé de 1 j'),
      ('2026-12-24', Freshness.soon, 'Dernier jour'),
      ('2026-12-25', Freshness.soon, 'Encore 1 j'),
      ('2027-01-07', Freshness.soon, 'Encore 14 j'),
      ('2027-01-08', Freshness.good, 'Jusqu’à janv. 2027'),
      ('2027-09-01', Freshness.good, 'Jusqu’à sept. 2027'),
    ]) {
      test('le 24 décembre 2026, $bestBefore donne « $text »', () {
        expect(deadline(bestBefore, DateTime(2026, 12, 24, 23, 30)), (
          freshness: freshness,
          text: text,
        ));
      });
    }

    test('compte des jours entiers au changement d’heure', () {
      expect(deadline('2027-03-29', DateTime(2027, 3, 27)).text, 'Encore 2 j');
    });
  });

  group('Stock', () {
    const top = Compartment(id: 'haut', name: 'Tiroir 1 (haut)');
    const bottom = Compartment(id: 'bas', name: 'Tiroir 2 (bas)');

    Item item(
      String name,
      String bestBefore, {
      Compartment place = top,
      int quantity = 1,
      String frozenOn = '2026-12-01',
    }) => Item(
      id: '$name $frozenOn',
      compartmentId: place.id,
      name: name,
      frozenOn: frozenOn,
      bestBefore: bestBefore,
      balance: quantity,
    );

    /// Ce qu'on lit dans un tiroir, comme « 5 Steaks hachés ».
    List<String> read(List<Item> items, [Compartment place = top]) => [
      for (final line in Stock(freezers: const [], items: items).linesIn(place))
        '${line.quantity} ${line.name}',
    ];

    test('range chaque produit dans son tiroir, le plus urgent en premier', () {
      final items = [
        item('Petits pois', '2027-09-06', place: bottom),
        item('Lasagnes', '2027-01-03'),
        item('Soupe', '2026-12-20', place: bottom),
        item('Épinards', '2027-09-06', place: bottom),
      ];
      expect(read(items), ['1 Lasagnes']);
      expect(read(items, bottom), ['1 Soupe', '1 Épinards', '1 Petits pois']);
    });

    test('cumule un même produit, malgré le pluriel et les accents', () {
      final stock = Stock(
        freezers: const [],
        items: [
          item('steak hache', '2027-03-24', quantity: 3),
          item('Steaks hachés', '2027-01-03', quantity: 2),
        ],
      );
      final line = stock.linesIn(top).single;
      expect((line.quantity, line.name), (5, 'Steaks hachés'));
      expect(line.bestBefore, '2027-01-03');
    });

    test('ne mélange ni les tiroirs ni les produits', () {
      final items = [
        item('Steaks hachés', '2027-01-03'),
        item('Steaks de thon', '2027-01-03'),
        item('Steaks hachés', '2027-01-03', place: bottom),
      ];
      expect(read(items), hasLength(2));
      expect(read(items, bottom), hasLength(1));
    });

    test('à date limite égale, met d’abord le lot congelé le premier', () {
      final items = [
        item('Pain', '2027-01-03', frozenOn: '2026-12-20'),
        item('Pain', '2027-01-03', frozenOn: '2026-12-10'),
      ];
      final [line] = Stock(freezers: const [], items: items).linesIn(top);
      expect(line.lots.first.frozenOn, '2026-12-10');
    });

    test('ignore les lots épuisés', () {
      expect(
        read([
          item('Pain', '2027-01-03', quantity: 0),
          item('Pain', '2027-02-03', quantity: 2, frozenOn: '2026-12-10'),
          item('Soupe', '2027-01-03', quantity: 0),
        ]),
        ['2 Pain'],
      );
    });

    test('sortir vide le lot le plus urgent, puis entame le suivant', () {
      final urgent = item('Pain', '2027-01-03');
      final other = item(
        'Pain',
        '2027-02-03',
        quantity: 2,
        frozenOn: '2026-12-10',
      );
      final stock = Stock(freezers: const [], items: [other, urgent]);
      final [line] = stock.linesIn(top);
      expect(line.lots.first, urgent);

      final [after] = stock.after(Movement.exit(line.lots.first)).linesIn(top);
      expect((after.quantity, after.bestBefore), (2, '2027-02-03'));
      expect(after.lots.first.id, other.id);
    });

    test('la ligne qu’on vient de toucher garde sa place, même à zéro', () {
      final bread = item('Pain', '2027-01-03');
      final before = Stock(
        freezers: const [],
        items: [
          bread,
          item('Soupe', '2027-01-10'),
          item('Pain', '2027-02-03', frozenOn: '2026-12-10'),
        ],
      );
      final line = before.linesIn(top).first;
      final kept = (key: line.key, bestBefore: line.bestBefore);
      List<String> names(Stock stock, {KeptLine? kept}) => [
        for (final line in stock.linesIn(top, kept: kept))
          '${line.quantity} ${line.name}',
      ];

      final after = before.after(Movement.exit(bread));
      expect(names(after), ['1 Soupe', '1 Pain']);
      expect(names(after, kept: kept), ['1 Pain', '1 Soupe']);

      final last = after.after(Movement.exit(after.line(line.key)!.lots.first));
      expect(names(last), ['1 Soupe']);
      expect(names(last, kept: kept), ['0 Pain', '1 Soupe']);
    });

    test('un stock négatif s’affiche à zéro', () {
      final lot = item('Pain', '2027-01-03', quantity: -1);
      expect(lot.quantity, 0);
      expect(lot.moved(2).quantity, 1);
    });
  });
}
