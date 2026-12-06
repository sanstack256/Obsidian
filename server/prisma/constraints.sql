-- PostgreSQL CHECK constraints to enforce OBSIDIAN banking invariants at the database engine level.
-- Apply after running `npx prisma migrate dev --name init` (or include directly in the migration SQL).

ALTER TABLE accounts
  ADD CONSTRAINT chk_accounts_balance_non_negative CHECK (balance_paise >= 0),
  ADD CONSTRAINT chk_accounts_daily_limit_positive CHECK (daily_limit_paise > 0);

ALTER TABLE transactions
  ADD CONSTRAINT chk_transactions_amount_positive CHECK (amount_paise > 0),
  ADD CONSTRAINT chk_transactions_distinct_accounts CHECK (
    from_account_id IS NULL OR to_account_id IS NULL OR from_account_id <> to_account_id
  );
