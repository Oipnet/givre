/// Un congélateur et ses emplacements, du haut vers le bas.
class Freezer {
  const Freezer({
    required this.id,
    required this.name,
    required this.compartments,
  });

  factory Freezer.fromJson(Map<String, dynamic> json) => Freezer(
    id: json['id'] as String,
    name: json['name'] as String,
    compartments: [
      for (final compartment in json['compartments'] as List)
        Compartment.fromJson(compartment as Map<String, dynamic>),
    ],
  );

  final String id;
  final String name;
  final List<Compartment> compartments;
}

/// Un tiroir ou une étagère.
class Compartment {
  const Compartment({required this.id, required this.name});

  factory Compartment.fromJson(Map<String, dynamic> json) =>
      Compartment(id: json['id'] as String, name: json['name'] as String);

  final String id;
  final String name;
}
