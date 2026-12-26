const _accents = 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ';
const _letters = 'aaaaaaceeeeiiiinooooouuuuyy';

/// Sans accents, ni majuscules, ni ponctuation : « Bœuf haché » devient « boeuf hache ».
String normalize(String text) => text
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAllMapped(
      RegExp('[$_accents]'),
      (match) => _letters[_accents.indexOf(match[0]!)],
    )
    // Un accent écrit à part de sa lettre, comme le font certains claviers.
    .replaceAll(RegExp(r'\p{M}', unicode: true), '')
    .replaceAll(RegExp(r'[^\p{L}\p{N}]+', unicode: true), ' ')
    .trim();

/// « Steaks hachés » devient « steak hache ». Un mot court garde sa fin : « bus », « riz ».
String singular(String text) => normalize(text)
    .split(' ')
    .map(
      (word) =>
          word.length > 3 ? word.replaceFirst(RegExp(r'[sx]$'), '') : word,
    )
    .join(' ');
