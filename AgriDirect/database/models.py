from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Enum, Text
from sqlalchemy.orm import relationship
from sqlalchemy.ext.declarative import declarative_base
from datetime import datetime
import enum

Base = declarative_base()


class RoleEnum(enum.Enum):
    FARMER = "Farmer"
    BUYER = "Buyer"
    ADMIN = "Admin"


class User(Base):
    __tablename__ = 'users'

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    phone = Column(String(15), unique=True, nullable=False)
    password = Column(String(100), nullable=False)
    nid = Column(String(20), unique=True, nullable=True)
    address = Column(Text, nullable=True)
    role = Column(Enum(RoleEnum), default=RoleEnum.BUYER)

    # Relationships
    crops = relationship("Crop", back_populates="farmer")
    orders = relationship("Order", back_populates="buyer")
    notifications = relationship("Notification", back_populates="user")


class Crop(Base):
    __tablename__ = 'crops'

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey('users.id'))
    name = Column(String(100), nullable=False)
    category = Column(String(50), nullable=False)
    stock_kg = Column(Float, nullable=False)
    price_per_kg = Column(Float, nullable=False)
    harvest_date = Column(DateTime, default=datetime.utcnow)
    image_path = Column(String(255), nullable=True)

    farmer = relationship("User", back_populates="crops")
    orders = relationship("Order", back_populates="crop")


class Order(Base):
    __tablename__ = 'orders'

    id = Column(Integer, primary_key=True, index=True)
    buyer_id = Column(Integer, ForeignKey('users.id'))
    crop_id = Column(Integer, ForeignKey('crops.id'))
    quantity = Column(Float, nullable=False)
    total_price = Column(Float, nullable=False)
    status = Column(String(50), default="Pending")  # Pending, Confirmed, Harvested, In-Transit, Delivered
    trx_id = Column(String(100), nullable=True)  # For bKash/Nagad/Bank
    payment_method = Column(String(50), nullable=True)
    order_date = Column(DateTime, default=datetime.utcnow)

    buyer = relationship("User", back_populates="orders")
    crop = relationship("Crop", back_populates="orders")


class Notification(Base):
    __tablename__ = 'notifications'

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('users.id'))
    message = Column(Text, nullable=False)
    is_read = Column(Integer, default=0)  # 0 = Unread, 1 = Read
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="notifications")