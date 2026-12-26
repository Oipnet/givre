/// Adresse de Givre, choisie à la compilation : `flutter run --dart-define=GIVRE_URL=https://…`.
///
/// C'est celle du site. L'appli passe par les mêmes routes que lui : l'API Symfony n'est pas joignable de l'extérieur.
final givreUrl = Uri.parse(
  const String.fromEnvironment(
    'GIVRE_URL',
    defaultValue: 'http://localhost:8080',
  ),
);
