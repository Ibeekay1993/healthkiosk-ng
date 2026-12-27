
-- Add role and email columns to profiles table if they don't exist
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;

-- Update the handle_new_user function to include role and email for future signups
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, first_name, last_name, email, role)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'last_name',
    NEW.email,
    NEW.raw_user_meta_data->>'role'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create the one-time backfill function to fix existing users
CREATE OR REPLACE FUNCTION public.backfill_profiles()
RETURNS TEXT AS $$
DECLARE
    inserted_count INTEGER := 0;
BEGIN
    -- Insert profiles for users from auth.users that don't have one
    INSERT INTO public.profiles (id, email, first_name, last_name, role)
    SELECT
        u.id,
        u.email,
        u.raw_user_meta_data->>'first_name',
        u.raw_user_meta_data->>'last_name',
        u.raw_user_meta_data->>'role'
    FROM
        auth.users u
    WHERE
        NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id);
    
    GET DIAGNOSTICS inserted_count = ROW_COUNT;

    RETURN 'Backfill complete. Inserted ' || inserted_count || ' missing profiles.';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
