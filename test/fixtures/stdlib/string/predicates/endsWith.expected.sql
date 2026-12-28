CASE WHEN starts_with(REVERSE('hello world'), REVERSE('world')) THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN NOT starts_with(REVERSE('hello world'), REVERSE('hello')) THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
