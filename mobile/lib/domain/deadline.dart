/// À partir de ce nombre de jours avant la date limite, un produit est à finir.
const soonDays = 14;

const _months = [
  'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', //
  'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
];

enum Freshness { good, soon, over }

/// Une date limite, prête à afficher. Le texte dit toujours l'état : la couleur ne suffit pas à tout le monde.
typedef Deadline = ({Freshness freshness, String text});

/// [bestBefore] est au format AAAA-MM-JJ. Le jour de la date limite, le produit est encore bon.
Deadline deadline(String bestBefore, DateTime now) {
  // En temps universel, un jour dure toujours 24 heures, même quand l'heure change.
  final limit = DateTime.parse('${bestBefore}T00:00:00Z');
  final today = DateTime.utc(now.year, now.month, now.day);

  return switch (limit.difference(today).inDays) {
    final days when days < 0 => (
      freshness: Freshness.over,
      text: 'Dépassé de ${-days} j',
    ),
    0 => (freshness: Freshness.soon, text: 'Dernier jour'),
    final days when days <= soonDays => (
      freshness: Freshness.soon,
      text: 'Encore $days j',
    ),
    _ => (
      freshness: Freshness.good,
      text: 'Jusqu’à ${_months[limit.month - 1]} ${limit.year}',
    ),
  };
}
