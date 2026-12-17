SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS=0;

DROP TABLE IF EXISTS `Prices`;
DROP TABLE IF EXISTS `Tracks`;
DROP TABLE IF EXISTS `Products`;
DROP TABLE IF EXISTS `Users`;

CREATE TABLE `Users` (
  `UserID` int(11) NOT NULL AUTO_INCREMENT,
  `Email` char(255) NOT NULL,
  `Created` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`UserID`),
  UNIQUE KEY `Email` (`Email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

CREATE TABLE `Products` (
  `ProductID` int(11) NOT NULL AUTO_INCREMENT,
  `ASIN` char(15) NOT NULL,
  `Region` char(5) NOT NULL,
  `ProductCode` char(5) NOT NULL,
  `ProductTitle` char(255) NOT NULL,
  `ProductUrl` char(255) NOT NULL,
  `ProductImage` char(255) NOT NULL,
  `ObservationSince` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `LastUpdate` int(11) NOT NULL,
  PRIMARY KEY (`ProductID`),
  UNIQUE KEY `ASIN` (`ASIN`,`Region`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

CREATE TABLE `Tracks` (
  `TrackID` int(11) NOT NULL AUTO_INCREMENT,
  `UserID` int(11) NOT NULL,
  `ProductID` int(11) NOT NULL,
  `Created` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `IsActive` tinyint(1) NOT NULL DEFAULT 1,
  `IsFavorite` tinyint(1) NOT NULL DEFAULT 0,
  `IsMuted` tinyint(1) NOT NULL DEFAULT 0,
  `PriceStarted` float NOT NULL,
  `PriceAlarm` float NOT NULL,
  `LastEmail` int(11) NOT NULL DEFAULT 0,
  `LastEmailPrice` float NOT NULL DEFAULT 0,
  PRIMARY KEY (`TrackID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

CREATE TABLE `Prices` (
  `PriceID` int(11) NOT NULL AUTO_INCREMENT,
  `ProductID` int(11) NOT NULL,
  `Price` float NOT NULL,
  `Time` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`PriceID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

SET FOREIGN_KEY_CHECKS=1;