import customtkinter as ctk
from tkinter import messagebox
from PIL import Image
import os
import database.connection as db_conn
from database.models import User, RoleEnum


# ইউজারের সেশন ধরে রাখার জন্য একটি ছোট ক্লাস
class UserSession:
    def __init__(self, user_id, name, role):
        self.id = user_id
        self.name = name
        self.role = role


class LoginApp(ctk.CTkFrame):
    def __init__(self, parent):
        super().__init__(parent, fg_color="#e8f8f5")
        self.place(x=0, y=0, relwidth=1, relheight=1)

        # --- ব্যাকগ্রাউন্ড ইমেজ ---
        current_dir = os.path.dirname(os.path.abspath(__file__))
        project_root = os.path.dirname(current_dir)
        self.bg_image_path = os.path.join(project_root, "bg.png")

        if os.path.exists(self.bg_image_path):
            try:
                pil_img = Image.open(self.bg_image_path)
                self.bg_img = ctk.CTkImage(light_image=pil_img, dark_image=pil_img, size=(1920, 1080))
                self.bg_label = ctk.CTkLabel(self, image=self.bg_img, text="")
                self.bg_label.place(x=0, y=0, relwidth=1, relheight=1)
            except Exception as e:
                print("Image Error:", e)

        self.card = None
        self.show_login_form()

    def show_login_form(self):
        if self.card:
            self.card.destroy()

        self.card = ctk.CTkFrame(self, fg_color="#ffffff", corner_radius=15)
        self.card.place(relx=0.5, rely=0.5, anchor="center")

        content = ctk.CTkFrame(self.card, fg_color="transparent")
        content.pack(padx=40, pady=40)

        ctk.CTkLabel(content, text="🌱\nAgriDirect", font=("Segoe UI", 24, "bold"), text_color="#10b981").pack(
            pady=(0, 5))
        ctk.CTkLabel(content, text="Farm-to-Table Direct Sales", font=("Segoe UI", 12), text_color="#64748b").pack(
            pady=(0, 25))

        self.phone_entry = ctk.CTkEntry(content, placeholder_text="ফোন নম্বর", width=320, height=42, fg_color="#f8fafc",
                                        text_color="#0f172a")
        self.phone_entry.pack(pady=8)

        self.pass_entry = ctk.CTkEntry(content, placeholder_text="পাসওয়ার্ড", show="*", width=320, height=42,
                                       fg_color="#f8fafc", text_color="#0f172a")
        self.pass_entry.pack(pady=8)

        ctk.CTkButton(content, text="লগইন করুন", width=320, height=45, fg_color="#10b981", hover_color="#059669",
                      font=("Segoe UI", 15, "bold"), command=self.handle_login).pack(pady=15)

        ctk.CTkButton(content, text="নতুন অ্যাকাউন্ট খুলুন", fg_color="transparent", text_color="#3b82f6", hover=False,
                      font=("Segoe UI", 13, "bold"), command=self.show_register_form).pack(pady=5)

    def show_register_form(self):
        if self.card:
            self.card.destroy()

        self.card = ctk.CTkFrame(self, fg_color="#ffffff", corner_radius=15)
        self.card.place(relx=0.5, rely=0.5, anchor="center")

        content = ctk.CTkFrame(self.card, fg_color="transparent")
        content.pack(padx=40, pady=40)

        ctk.CTkLabel(content, text="🌱\nAgriDirect", font=("Segoe UI", 24, "bold"), text_color="#10b981").pack(
            pady=(0, 5))
        ctk.CTkLabel(content, text="নতুন অ্যাকাউন্ট তৈরি করুন", font=("Segoe UI", 12), text_color="#64748b").pack(
            pady=(0, 20))

        self.reg_name_entry = ctk.CTkEntry(content, placeholder_text="আপনার সম্পূর্ণ নাম", width=320, height=42,
                                           fg_color="#f8fafc", text_color="#0f172a")
        self.reg_name_entry.pack(pady=6)

        self.reg_phone_entry = ctk.CTkEntry(content, placeholder_text="ফোন নম্বর", width=320, height=42,
                                            fg_color="#f8fafc", text_color="#0f172a")
        self.reg_phone_entry.pack(pady=6)

        self.reg_pass_entry = ctk.CTkEntry(content, placeholder_text="নতুন পাসওয়ার্ড", show="*", width=320, height=42,
                                           fg_color="#f8fafc", text_color="#0f172a")
        self.reg_pass_entry.pack(pady=6)

        self.reg_role_var = ctk.StringVar(value="Buyer (ক্রেতা)")
        ctk.CTkComboBox(content, values=["Buyer (ক্রেতা)", "Farmer (কৃষক)"], variable=self.reg_role_var, width=320,
                        height=42, button_color="#10b981", button_hover_color="#059669").pack(pady=12)

        ctk.CTkButton(content, text="রেজিস্টার করুন", width=320, height=45, fg_color="#f59e0b", hover_color="#d97706",
                      font=("Segoe UI", 15, "bold"), command=self.handle_register).pack(pady=10)

        ctk.CTkButton(content, text="লগইন পেজে ফিরে যান", fg_color="transparent", text_color="#3b82f6", hover=False,
                      font=("Segoe UI", 13, "bold"), command=self.show_login_form).pack(pady=5)

    def handle_login(self):
        phone = self.phone_entry.get().strip()
        password = self.pass_entry.get().strip()

        if not phone or not password:
            messagebox.showerror("ত্রুটি", "সব ফিল্ড পূরণ করুন!", parent=self)
            return

        db = db_conn.get_db_session()
        try:
            # ডেটাবেস থেকে ইউজার খোঁজা হচ্ছে
            db_user = db.query(User).filter(User.phone == phone, User.password == password).first()

            if not db_user:
                messagebox.showerror("ত্রুটি", "ফোন নম্বর বা পাসওয়ার্ড ভুল!", parent=self)
                return

            # আসল ইউজারের তথ্য দিয়ে সেশন তৈরি করা হচ্ছে
            user_session = UserSession(user_id=db_user.id, name=db_user.name, role=db_user.role.value)

            if hasattr(self, 'bg_label'):
                self.bg_label.destroy()
            self.destroy()

            # রোল অনুযায়ী ড্যাশবোর্ডে পাঠানো হচ্ছে
            if user_session.role == "Farmer":
                from views.farmer_dashboard import FarmerDashboard
                FarmerDashboard(self.master, user_session)
            else:
                from views.buyer_dashboard import BuyerDashboard
                BuyerDashboard(self.master, user_session)

        except Exception as e:
            messagebox.showerror("ত্রুটি", f"ডেটাবেস এরর: {e}", parent=self)
        finally:
            db.close()

    def handle_register(self):
        name = self.reg_name_entry.get().strip()
        phone = self.reg_phone_entry.get().strip()
        password = self.reg_pass_entry.get().strip()
        role_selection = self.reg_role_var.get()

        if not name or not phone or not password:
            messagebox.showerror("ত্রুটি", "সব ফিল্ড সঠিকভাবে পূরণ করুন!", parent=self)
            return

        db = db_conn.get_db_session()
        try:
            # চেক করা হচ্ছে এই নম্বরে আগে অ্যাকাউন্ট আছে কি না
            existing_user = db.query(User).filter(User.phone == phone).first()
            if existing_user:
                messagebox.showerror("ত্রুটি", "এই ফোন নম্বরে আগে থেকেই অ্যাকাউন্ট আছে!", parent=self)
                return

            # Role নির্ধারণ করা হচ্ছে
            role_enum = RoleEnum.FARMER if "Farmer" in role_selection or "কৃষক" in role_selection else RoleEnum.BUYER

            # ডেটাবেসে নতুন ইউজার সেভ করা হচ্ছে
            new_user = User(name=name, phone=phone, password=password, role=role_enum)
            db.add(new_user)
            db.commit()

            messagebox.showinfo("সফল", "রেজিস্ট্রেশন সফল হয়েছে! এবার লগইন করুন।", parent=self)
            self.show_login_form()

        except Exception as e:
            db.rollback()
            messagebox.showerror("ত্রুটি", f"ডেটাবেস এরর: {e}", parent=self)
        finally:
            db.close()