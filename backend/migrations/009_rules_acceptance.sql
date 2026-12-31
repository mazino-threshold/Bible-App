-- When each member agreed to the BBRC Rules of Engagement. The app shows the rules at registration, and an account
-- is only created once they are accepted, so this is set for everyone who registers from now on.
-- Members who joined before the rules were added stay null: they have not agreed in the app.
ALTER TABLE users ADD COLUMN rules_accepted_at TIMESTAMPTZ;

-- Kept with a deleted account so a restored one keeps its acceptance
ALTER TABLE deleted_users ADD COLUMN rules_accepted_at TIMESTAMPTZ;
