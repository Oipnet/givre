/// Le compte connecté.
class Account {
  const Account({
    required this.id,
    required this.email,
    required this.firstName,
  });

  factory Account.fromJson(Map<String, dynamic> json) => Account(
    id: json['id'] as String,
    email: json['email'] as String,
    firstName: json['firstName'] as String,
  );

  final String id;
  final String email;
  final String firstName;
}
