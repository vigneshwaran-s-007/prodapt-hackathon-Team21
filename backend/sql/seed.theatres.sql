-- 12 real Chennai venues — same rows as the backend's static seed
-- (src/repositories/theatreRepository.js) so static and db modes match.
INSERT INTO theatres (id, name, location, lat, lng, screens) VALUES
  (1,  'AGS Cinemas',              'T. Nagar, Chennai',       13.041800, 80.234100, 4),
  (2,  'PVR VR Mall',              'Anna Nagar, Chennai',     13.085000, 80.210100, 6),
  (3,  'Sathyam Cinemas',          'Royapettah, Chennai',     13.056900, 80.260700, 6),
  (4,  'INOX Chennai Citi Centre', 'Mylapore, Chennai',       13.033500, 80.271200, 4),
  (5,  'Rohini Silver Screens',    'Koyambedu, Chennai',      13.069400, 80.194800, 3),
  (6,  'Kasi Theatre',             'Ashok Nagar, Chennai',    13.038900, 80.210000, 2),
  (7,  'PVR Grand Galada',         'Pallavaram, Chennai',     12.967500, 80.150000, 5),
  (8,  'Escape Cinemas',           'Express Avenue, Chennai', 13.059600, 80.264100, 8),
  (9,  'Vetri Theatres',           'Chromepet, Chennai',      12.951600, 80.146200, 2),
  (10, 'Jazz Cinemas LUXE',        'Vadapalani, Chennai',     13.050300, 80.212100, 5),
  (11, 'Mayajaal Multiplex',       'ECR, Chennai',            12.830000, 80.240000, 15),
  (12, 'Abirami Mega Mall',        'Purasawalkam, Chennai',   13.087800, 80.256500, 6);
