-- Creates the SiteRyze user and databases on a PostgreSQL installed on this laptop.
-- Safe to run again: it only creates what is missing and resets the local password.
-- Run as the postgres admin (it asks for that password):
--   & "C:\Program Files\PostgreSQL\19\bin\psql.exe" -U postgres -h localhost -p 5432 -f scripts/create-local-db.sql
-- The siteryze/siteryze login is for local development only.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'siteryze') THEN
    CREATE ROLE siteryze LOGIN PASSWORD 'siteryze';
  ELSE
    ALTER ROLE siteryze WITH LOGIN PASSWORD 'siteryze';
  END IF;
END
$$;

SELECT 'CREATE DATABASE siteryze OWNER siteryze'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'siteryze') \gexec

SELECT 'CREATE DATABASE siteryze_test OWNER siteryze'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'siteryze_test') \gexec

-- What exists now:
SELECT rolname AS "user", rolcanlogin AS "can sign in" FROM pg_roles WHERE rolname = 'siteryze';
SELECT datname AS "database", pg_get_userbyid(datdba) AS "owner" FROM pg_database WHERE datname LIKE 'siteryze%';
