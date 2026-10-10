-- Seed data for ITH Linktree initial links
-- To use: Open the Supabase SQL Editor and copy/paste this entire file, then execute.
-- This will insert the 8 original links if they don't already exist.

INSERT INTO links (id, title, url, platform, icon, category, featured, display_order, clicks, active)
VALUES
  (
    'link_01',
    'Open-Source Repositories',
    'https://github.com/innotech-hub',
    'GitHub',
    'fa-brands fa-github',
    'CODE',
    true,
    1,
    0,
    true
  ),
  (
    'link_02',
    'Official Innotech Hub Website',
    'https://innotechhub.in',
    'Website',
    'fa-solid fa-globe',
    'WEB',
    true,
    2,
    0,
    true
  ),
  (
    'link_03',
    'Instagram',
    'https://www.instagram.com/innotechhub.official/',
    'Instagram',
    'fa-brands fa-instagram',
    'SOCIAL',
    false,
    3,
    0,
    true
  ),
  (
    'link_04',
    'LinkedIn Company Page',
    'https://www.linkedin.com/company/innotechhub-official',
    'LinkedIn',
    'fa-brands fa-linkedin',
    'SOCIAL',
    false,
    4,
    0,
    true
  ),
  (
    'link_05',
    'YouTube Channel & Media',
    'https://www.youtube.com/@innotechhub.official',
    'YouTube',
    'fa-brands fa-youtube',
    'MEDIA',
    false,
    5,
    0,
    true
  ),
  (
    'link_06',
    'X (Twitter) Updates',
    'https://x.com/InnotechH93449',
    'X / Twitter',
    'fa-brands fa-x-twitter',
    'SOCIAL',
    false,
    6,
    0,
    true
  ),
  (
    'link_07',
    'Official Discord Community',
    'https://discord.gg/innotechhub',
    'Discord',
    'fa-brands fa-discord',
    'COMMUNITY',
    false,
    7,
    0,
    true
  ),
  (
    'link_08',
    'Direct Developer Inquiries',
    'mailto:contact@innotechhub.in',
    'Email',
    'fa-solid fa-envelope',
    'COMMUNITY',
    false,
    8,
    0,
    true
  )
ON CONFLICT (id) DO NOTHING;
