-- Demo seed: one company, one owner, three agents, six listings, six posts.
-- Photo paths point at the files bundled in the SPA (/images/listings/*.jpg)
-- so the demo looks complete before anyone uploads real media.

insert into public.companies (id, name, name_zh, slug, phone, wechat, city, country, currency)
values ('c-propertybee', 'MOYA Real Estate', null, 'moya-real-estate', '+86 138 0000 0000', 'moya', 'San José', 'CR', 'USD')
on conflict (id) do nothing;

insert into public.team_members (id, company_id, user_id, display_name, phone, email, role)
values
  ('m-owner', 'c-propertybee', '30e9528e-7c99-46d6-9b36-0cd67a7cd2cd', 'Property Bee Owner', '+86 138 0000 0000', 'hello@pengyilabs.com', 'owner'),
  ('m-1', 'c-propertybee', null, 'Chen Wei', '+86 138 0000 1111', 'chen.wei@propertybee.app', 'agent'),
  ('m-2', 'c-propertybee', null, 'Lin Yue', '+86 138 0000 2222', 'lin.yue@propertybee.app', 'agent'),
  ('m-3', 'c-propertybee', null, 'Zhao Min', '+86 138 0000 3333', 'zhao.min@propertybee.app', 'agent')
on conflict (id) do nothing;

insert into public.buildings (id, company_id, payload) values
  ('b-001', 'c-propertybee', '{
    "name": "Skygarden",
    "city": "Curridabat",
    "country": "CR",
    "address": "Curridabat, San José, Costa Rica",
    "amenities": ["pool", "gym", "guest_parking", "lobby", "football", "tennis", "event_room", "bbq"],
    "photos": [
      {"src": "/images/listings/garden1.jpg", "label": "Pool"},
      {"src": "/images/listings/garden2.jpg", "label": "Gardens & BBQ area"},
      {"src": "/images/listings/condo2.jpg", "label": "Lobby"},
      {"src": "/images/listings/condo4.jpg", "label": "Gym"},
      {"src": "/images/listings/garden3.jpg", "label": "Football court"},
      {"src": "/images/listings/garden4.jpg", "label": "Tennis court"},
      {"src": "/images/listings/villa1.jpg", "label": "Event room"},
      {"src": "/images/listings/view1.jpg", "label": "Guest parking & views"}
    ],
    "notes": "Family-oriented towers with full amenities.",
    "updatedAt": "2026-11-01"
  }'::jsonb),
  ('b-002', 'c-propertybee', '{
    "name": "Harbour Residences",
    "city": "Toronto",
    "country": "CA",
    "address": "Harbourfront, Toronto, ON, Canada",
    "amenities": ["gym", "guest_parking", "lobby"],
    "photos": [
      {"src": "/images/listings/view2.jpg", "label": "Harbour view"},
      {"src": "/images/listings/loft1.jpg", "label": "Residence interior"}
    ],
    "notes": "Downtown tower managed for Chinese partners.",
    "updatedAt": "2026-11-03"
  }'::jsonb)
on conflict (id) do nothing;

insert into public.listings (id, company_id, created_by, status, type, price, currency, payload) values
  ('l-2001', 'c-propertybee', 'm-owner', 'active', 'rent', 1000, 'USD', '{
    "title": "Skygarden 2-Bed Condo",
    "location": "Curridabat · Skygarden",
    "unitNumber": "Tower A · 704",
    "propertyType": "apartment",
    "buildingId": "b-001",
    "beds": 2, "baths": 2, "area": 85,
    "parking": {"count": 1, "type": "covered"},
    "furnishedLevel": "full",
    "petsAllowed": true, "petPolicy": "restricted",
    "dealTerms": {"mode": "split_50", "amount": 0, "currency": "USD"},
    "isOwnerProperty": true,
    "photos": ["/images/listings/condo1.jpg", "/images/listings/condo2.jpg", "/images/listings/view1.jpg"],
    "cover": "/images/listings/condo1.jpg",
    "videos": [],
    "agent": "Chen Wei, Lin Yue",
    "ownerName": "Carlos Jiménez",
    "ownerPhone": "+506 8888-1234",
    "notes": "Unit faces the garden. Owner accepts 50% split.",
    "country": "CR",
    "updatedAt": "2026-11-01"
  }'::jsonb),
  ('l-2002', 'c-propertybee', 'm-owner', 'active', 'rent', 650, 'USD', '{
    "title": "Skygarden Studio",
    "location": "Curridabat · Skygarden",
    "unitNumber": "Tower B · 210",
    "propertyType": "apartment",
    "buildingId": "b-001",
    "beds": 1, "baths": 1, "area": 45,
    "parking": {"count": 1, "type": "covered"},
    "furnishedLevel": "none",
    "petsAllowed": false, "petPolicy": "no",
    "dealTerms": {"mode": "fixed", "amount": 150, "currency": "USD"},
    "isOwnerProperty": false,
    "photos": ["/images/listings/condo3.jpg", "/images/listings/condo4.jpg"],
    "cover": "/images/listings/condo3.jpg",
    "videos": [],
    "agent": "Zhao Min",
    "ownerName": "María Rojas",
    "ownerPhone": "+506 8777-5678",
    "notes": "Managed for third-party owner. Fixed $150 per rental.",
    "country": "CR",
    "updatedAt": "2026-11-02"
  }'::jsonb),
  ('l-2003', 'c-propertybee', 'm-owner', 'active', 'sale', 185000, 'USD', '{
    "title": "Curridabat Family House",
    "location": "Curridabat · 800m east of Plaza del Sol",
    "unitNumber": "",
    "propertyType": "house",
    "buildingId": "",
    "beds": 3, "baths": 2, "area": 220,
    "parking": {"count": 2, "type": "private"},
    "furnishedLevel": "none",
    "petsAllowed": true, "petPolicy": "yes",
    "dealTerms": {"mode": "owner_100", "amount": 0, "currency": "USD"},
    "isOwnerProperty": true,
    "photos": ["/images/listings/villa1.jpg", "/images/listings/villa2.jpg", "/images/listings/garden1.jpg"],
    "cover": "/images/listings/villa1.jpg",
    "videos": [],
    "agent": "Chen Wei",
    "ownerName": "Carlos Jiménez",
    "ownerPhone": "+506 8888-1234",
    "notes": "Pet-friendly garden. Owner pays 100% of commission.",
    "country": "CR",
    "updatedAt": "2026-11-03"
  }'::jsonb),
  ('l-2004', 'c-propertybee', 'm-owner', 'active', 'rent', 2600, 'CAD', '{
    "title": "Toronto Downtown Condo",
    "location": "Toronto · Harbourfront",
    "unitNumber": "3205",
    "propertyType": "apartment",
    "buildingId": "b-002",
    "beds": 2, "baths": 1, "area": 70,
    "parking": {"count": 1, "type": "covered"},
    "furnishedLevel": "full",
    "petsAllowed": true, "petPolicy": "restricted",
    "dealTerms": {"mode": "split_50", "amount": 0, "currency": "CAD"},
    "isOwnerProperty": true,
    "photos": ["/images/listings/view2.jpg", "/images/listings/view3.jpg"],
    "cover": "/images/listings/view2.jpg",
    "videos": [],
    "agent": "Lin Yue, Zhao Min",
    "ownerName": "Wei Zhang",
    "ownerPhone": "+1 416-555-0198",
    "notes": "Owned by Chinese partner, managed by Property Bee.",
    "country": "CA",
    "updatedAt": "2026-11-03"
  }'::jsonb),
  ('l-2005', 'c-propertybee', 'm-owner', 'pending', 'rent', 3200, 'CAD', '{
    "title": "Vancouver Townhouse",
    "location": "Vancouver · Oak Street",
    "unitNumber": "",
    "propertyType": "townhouse",
    "buildingId": "",
    "beds": 3, "baths": 2, "area": 140,
    "parking": {"count": 2, "type": "private"},
    "furnishedLevel": "none",
    "petsAllowed": true, "petPolicy": "yes",
    "dealTerms": {"mode": "fixed", "amount": 300, "currency": "CAD"},
    "isOwnerProperty": false,
    "photos": ["/images/listings/town1.jpg", "/images/listings/town2.jpg", "/images/listings/town3.jpg"],
    "cover": "/images/listings/town1.jpg",
    "videos": [],
    "agent": "Chen Wei",
    "ownerName": "Li Hua",
    "ownerPhone": "+1 604-555-0142",
    "notes": "",
    "country": "CA",
    "updatedAt": "2026-11-04"
  }'::jsonb),
  ('l-2006', 'c-propertybee', 'm-owner', 'other_agent', 'sale', 210000, 'USD', '{
    "title": "Skygarden 3-Bed Corner",
    "location": "Curridabat · Skygarden",
    "unitNumber": "Tower A · 1102",
    "propertyType": "apartment",
    "buildingId": "b-001",
    "beds": 3, "baths": 2, "area": 120,
    "parking": {"count": 2, "type": "covered"},
    "furnishedLevel": "semi",
    "petsAllowed": true, "petPolicy": "restricted",
    "dealTerms": {"mode": "split_50", "amount": 0, "currency": "USD"},
    "isOwnerProperty": true,
    "photos": ["/images/listings/villa3.jpg", "/images/listings/villa4.jpg"],
    "cover": "/images/listings/villa3.jpg",
    "videos": [],
    "agent": "Lin Yue",
    "ownerName": "Carlos Jiménez",
    "ownerPhone": "+506 8888-1234",
    "notes": "Sold by another agency; kept for market tracking.",
    "country": "CR",
    "updatedAt": "2026-11-05"
  }'::jsonb)
on conflict (id) do nothing;

insert into public.listing_agents (listing_id, member_id) values
  ('l-2001', 'm-1'), ('l-2001', 'm-2'),
  ('l-2002', 'm-3'),
  ('l-2003', 'm-1'),
  ('l-2004', 'm-2'), ('l-2004', 'm-3'),
  ('l-2005', 'm-1'),
  ('l-2006', 'm-2')
on conflict do nothing;

insert into public.posts (id, company_id, listing_id, author_member_id, status, payload) values
  ('p-2001', 'c-propertybee', 'l-2001', 'm-1', 'planned', '{
    "listingTitle": "Skygarden 2-Bed Condo",
    "title": "Skygarden 2-Bed Condo · Featured home",
    "text": "Wake up to garden views in Curridabat. 2 bedrooms, 2 baths and full amenities at Skygarden — book a private viewing this week.",
    "images": ["/images/listings/condo1.jpg", "/images/listings/condo2.jpg", "/images/listings/view1.jpg"],
    "media": "carousel",
    "platforms": ["Facebook", "Instagram"],
    "templateId": 2,
    "hashtags": "#Curridabat #Skygarden #DreamHome #CostaRica",
    "date": "2026-12-17",
    "createdAt": "2026-12-17T09:20:00.000Z"
  }'::jsonb),
  ('p-2002', 'c-propertybee', 'l-2002', 'm-3', 'draft', '{
    "listingTitle": "Skygarden Studio",
    "title": "Skygarden Studio · Rent spotlight",
    "text": "Compact, stylish and ready to move in. 45 m² studio in Skygarden from $650/month — ideal for young professionals.",
    "images": ["/images/listings/condo3.jpg"],
    "media": "single",
    "platforms": ["Facebook"],
    "templateId": null,
    "hashtags": "#Curridabat #Renta #StudioGoals",
    "date": "2026-12-15",
    "createdAt": "2026-12-17T06:05:00.000Z"
  }'::jsonb),
  ('p-2003', 'c-propertybee', 'l-2004', 'm-2', 'planned', '{
    "listingTitle": "Toronto Downtown Condo",
    "title": "Toronto Downtown Condo · Just listed",
    "text": "A light-filled 2-bedroom condo on Harbourfront with skyline views. Swipe for the living room and terrace.",
    "images": ["/images/listings/view2.jpg", "/images/listings/view3.jpg"],
    "media": "carousel",
    "platforms": ["wxch", "wx"],
    "templateId": 1,
    "hashtags": "#Toronto #Harbourfront #JustListed #加拿大房产",
    "date": "2026-12-19",
    "createdAt": "2026-12-16T10:40:00.000Z"
  }'::jsonb),
  ('p-2004', 'c-propertybee', 'l-2003', 'm-1', 'planned', '{
    "listingTitle": "Curridabat Family House",
    "title": "Curridabat Family House · Open house",
    "text": "Join our open house this weekend in Curridabat. 3 bedrooms, pet-friendly garden and a quiet street near Plaza del Sol.",
    "images": ["/images/listings/villa1.jpg", "/images/listings/garden1.jpg"],
    "media": "carousel",
    "platforms": ["Facebook", "Instagram", "wx"],
    "templateId": 5,
    "hashtags": "#Curridabat #OpenHouse #FamilyHome #PetFriendly",
    "date": "2026-12-12",
    "createdAt": "2026-12-15T11:00:00.000Z"
  }'::jsonb),
  ('p-2005', 'c-propertybee', 'l-2005', 'm-1', 'draft', '{
    "listingTitle": "Vancouver Townhouse",
    "title": "Vancouver Townhouse · Market insight",
    "text": "Why Oak Street townhomes keep climbing — a short walkthrough of our newest Vancouver rental.",
    "images": ["/images/listings/town1.jpg"],
    "media": "single",
    "platforms": ["Facebook"],
    "templateId": null,
    "hashtags": "#Vancouver #Townhouse #MarketUpdate",
    "date": "2026-12-21",
    "createdAt": "2026-12-14T07:30:00.000Z"
  }'::jsonb),
  ('p-2006', 'c-propertybee', 'l-2001', 'm-2', 'planned', '{
    "listingTitle": "Skygarden 2-Bed Condo",
    "title": "Skygarden 2-Bed Condo · Amenities tour",
    "text": "Pool, gym, tennis and an event room — the Skygarden amenities your next home comes with.",
    "images": ["/images/listings/garden1.jpg", "/images/listings/garden2.jpg", "/images/listings/garden3.jpg"],
    "media": "carousel",
    "platforms": ["Instagram"],
    "templateId": 3,
    "hashtags": "#Skygarden #Amenities #Lifestyle",
    "date": "2026-12-09",
    "createdAt": "2026-12-13T08:00:00.000Z"
  }'::jsonb)
on conflict (id) do nothing;
