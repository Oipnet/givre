/// Un appel au serveur qui n'a pas abouti. [message] peut être montré tel quel.
sealed class GivreException implements Exception {
  const GivreException(this.message);

  final String message;

  @override
  String toString() => '$runtimeType: $message';
}

/// Pas de réponse, ou une réponse qui ne vient pas de Givre.
class NoAnswer extends GivreException {
  const NoAnswer()
    : super('Pas de réponse. Vérifiez le réseau, puis réessayez.');
}

/// Le serveur a répondu non.
class Refused extends GivreException {
  const Refused(this.status, super.message, [this.fields = const {}]);

  /// Lit le corps d'une erreur : `message`, et les champs refusés par Symfony dans `data.violations`.
  factory Refused.fromJson(int status, Object? json) {
    final fields = <String, String>{};
    if (json case {'data': {'violations': final List<dynamic> violations}}) {
      for (final violation in violations) {
        if (violation case {
          'propertyPath': final String field,
          'message': final String message,
        }) {
          fields.putIfAbsent(field, () => message);
        }
      }
    }
    final message = switch (json) {
      {'message': final String message} => message,
      _ => 'La demande a échoué. Réessayez.',
    };
    return Refused(status, message, fields);
  }

  final int status;

  /// Vrai si la même demande peut réussir plus tard : serveur en panne, trop de demandes, ou session à rouvrir.
  bool get isTemporary => status >= 500 || status == 429 || status == 401;

  /// Message par champ de formulaire.
  final Map<String, String> fields;
}
