import 'package:flutter/foundation.dart';

import '../../data/session_repository.dart';
import '../submission.dart';

class HomeViewModel extends ChangeNotifier with Submission {
  HomeViewModel(this._sessions);

  final SessionRepository _sessions;

  Future<void> signOut() => submit(_sessions.signOut);
}
