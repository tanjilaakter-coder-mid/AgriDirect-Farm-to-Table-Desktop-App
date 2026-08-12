from database.connection import engine
from database.models import Base

def init_db():
    print("ডাটাবেসের সাথে কানেক্ট করা হচ্ছে...")
    # ডাটাবেজে সকল টেবিল তৈরি করার কমান্ড
    Base.metadata.create_all(bind=engine)
    print("অভিনন্দন! ডাটাবেস টেবিলগুলো সফলভাবে তৈরি হয়েছে।")

if __name__ == "__main__":
    init_db()