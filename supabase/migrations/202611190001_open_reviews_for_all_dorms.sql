begin;

-- Ownership policies, column grants, review checks, and the dorm foreign key still apply.
drop policy if exists reviews_rental_listing_insert on public.reviews;
drop policy if exists reviews_rental_listing_update on public.reviews;

commit;
