from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from database.models import Base

# PostgreSQL Connection URL (এখানে ডেটাবেসের সঠিক নাম 'agridirect' দেওয়া হয়েছে)
DATABASE_URL = 'postgresql://postgres:456123@localhost:5432/agridirect'

# PostgreSQL-এর জন্য ইঞ্জিন তৈরি
engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# টেবিলগুলো স্বয়ংক্রিয়ভাবে তৈরি করার জন্য (যদি আগে থেকে তৈরি না থাকে)
Base.metadata.create_all(bind=engine)

def get_db_session():
    return SessionLocal()