CREATE TABLE exam_attempts (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX exam_attempts_user_date ON exam_attempts(user_id, completed_at DESC);
