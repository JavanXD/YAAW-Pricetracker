INSERT INTO Users (UserID, Email) VALUES (1, 'tracker@example.com');

INSERT INTO Products (ProductID, ASIN, Region, ProductCode, ProductTitle, ProductUrl, ProductImage, LastUpdate)
VALUES
  (1, 'B005ZAJTZ2', 'de', 'EUR', 'Stale product', 'https://www.amazon.de/dp/B005ZAJTZ2', '', UNIX_TIMESTAMP() - 90000),
  (2, 'B009TEST01', 'de', 'EUR', 'Fresh product', 'https://www.amazon.de/dp/B009TEST01', '', UNIX_TIMESTAMP());

INSERT INTO Tracks (TrackID, UserID, ProductID, IsActive, IsMuted, PriceStarted, PriceAlarm, LastEmail, LastEmailPrice)
VALUES
  (1, 1, 1, 1, 1, 10.0, 999.0, 0, 0),
  (2, 1, 2, 1, 1, 10.0, 999.0, 0, 0);