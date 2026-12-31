-- One evaluation, in a session of elo_readonly (see setup.sql). Replace the
-- comment with the compiled Elo expression, and bind its input as $1 (jsonb, or
-- the columns the expression reads): a value never goes in the text of the query.
BEGIN READ ONLY;
SELECT ( /* compiled Elo expression here */ ) AS result;
COMMIT;
