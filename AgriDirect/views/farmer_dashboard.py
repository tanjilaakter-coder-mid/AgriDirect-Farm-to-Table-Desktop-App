import customtkinter as ctk
from tkinter import filedialog, messagebox
from PIL import Image
import os
from datetime import datetime
import database.connection as db_conn
# Notification মডেলটি যুক্ত করা হয়েছে
from database.models import Crop, Order, Notification


class FarmerDashboard(ctk.CTkFrame):
    def __init__(self, parent, user):
        super().__init__(parent, fg_color="#f0f4f8")
        self.pack(fill="both", expand=True)
        self.user = user
        self.db = db_conn.get_db_session()
        self.image_path = ""

        # --- Top Navigation Bar ---
        nav_bar = ctk.CTkFrame(self, fg_color="#064e3b", corner_radius=0, height=65)
        nav_bar.pack(fill="x")

        ctk.CTkLabel(nav_bar, text="🌱 AgriDirect", font=("Segoe UI", 22, "bold"), text_color="#34d399").pack(
            side="left", padx=(25, 5), pady=15)
        ctk.CTkLabel(nav_bar, text="| FARMER HUB", font=("Segoe UI", 12, "bold"), text_color="#a7f3d0").pack(
            side="left")
        ctk.CTkLabel(nav_bar, text=f"👤 {self.user.name} (NID Verified ☑)", font=("Segoe UI", 15),
                     text_color="white").pack(side="left", padx=20)

        ctk.CTkButton(nav_bar, text="Logout", fg_color="#ef4444", width=80, command=self.logout).pack(side="right",
                                                                                                      padx=15, pady=15)
        ctk.CTkButton(nav_bar, text="🔄 Switch to Buyer", fg_color="#3b82f6", width=140,
                      command=self.verify_pin_and_switch).pack(side="right", padx=5)
        ctk.CTkButton(nav_bar, text="🔑 Set PIN", fg_color="#f59e0b", width=80, command=self.show_pin_modal).pack(
            side="right", padx=5)

        self.msg_btn = ctk.CTkButton(nav_bar, text="💬 Messages", fg_color="#f97316", text_color="white", width=100,
                                     command=self.show_chat_modal)
        self.msg_btn.pack(side="right", padx=5)

        self.alert_btn = ctk.CTkButton(nav_bar, text="🔔 Alerts (0)", fg_color="#fbbf24", text_color="black", width=100,
                                       command=self.show_notifications)
        self.alert_btn.pack(side="right", padx=15)

        # --- Middle Tabs ---
        tab_frame = ctk.CTkFrame(self, fg_color="transparent")
        tab_frame.pack(pady=20)
        self.tab_control = ctk.CTkSegmentedButton(tab_frame, values=["📦 Inventory & Add Crop", "⛅ Weather & Market",
                                                                     "📜 Orders & Reviews"],
                                                  command=self.switch_tab, selected_color="#059669",
                                                  selected_hover_color="#047857", font=("Segoe UI", 13, "bold"))
        self.tab_control.pack()
        self.tab_control.set("📦 Inventory & Add Crop")

        # --- Main Content Area ---
        self.main_content = ctk.CTkFrame(self, fg_color="transparent")
        self.main_content.pack(fill="both", expand=True, padx=40, pady=10)

        self.frames = {}
        self.setup_inventory_frame()
        self.setup_weather_frame()
        self.setup_orders_frame()

        self.switch_tab("📦 Inventory & Add Crop")
        self.load_alerts_count()  # Load initial notifications count

    def load_alerts_count(self):
        unread = self.db.query(Notification).filter(Notification.user_id == getattr(self.user, 'id', 1),
                                                    Notification.is_read == 0).count()
        if unread > 0:
            self.alert_btn.configure(text=f"🔔 Alerts ({unread})", fg_color="#ef4444", text_color="white")
        else:
            self.alert_btn.configure(text="🔔 Alerts (0)", fg_color="#fbbf24", text_color="black")

    def switch_tab(self, tab_name):
        for frame in self.frames.values(): frame.pack_forget()
        self.frames[tab_name].pack(fill="both", expand=True)
        if tab_name == "📜 Orders & Reviews": self.load_orders()

    # --- SETUP FRAMES ---
    def setup_inventory_frame(self):
        frame = ctk.CTkFrame(self.main_content, fg_color="transparent")
        self.frames["📦 Inventory & Add Crop"] = frame

        left_panel = ctk.CTkFrame(frame, width=320, fg_color="white", corner_radius=15, border_width=1,
                                  border_color="#e2e8f0")
        left_panel.pack(side="left", fill="y", padx=(0, 25))
        left_panel.pack_propagate(False)

        ctk.CTkLabel(left_panel, text="Add Crop 🌾", font=("Segoe UI", 20, "bold"), text_color="#0f172a").pack(pady=20)

        self.name_entry = ctk.CTkEntry(left_panel, placeholder_text="Crop Name", width=260, height=35)
        self.name_entry.pack(pady=(0, 15))

        self.cat_var = ctk.StringVar(value="Vegetables")
        ctk.CTkComboBox(left_panel, values=["Vegetables", "Fruits", "Grains"], variable=self.cat_var, width=260,
                        height=35).pack(pady=(0, 15))

        self.qty_entry = ctk.CTkEntry(left_panel, placeholder_text="Quantity (kg)", width=260, height=35)
        self.qty_entry.pack(pady=(0, 15))

        self.price_entry = ctk.CTkEntry(left_panel, placeholder_text="Price per kg (Tk)", width=260, height=35)
        self.price_entry.pack(pady=(0, 15))

        self.img_btn = ctk.CTkButton(left_panel, text="🖼️ Add Image", fg_color="#475569", width=260, height=35,
                                     command=self.select_image)
        self.img_btn.pack(pady=5)

        ctk.CTkButton(left_panel, text="+ Add to Stock", fg_color="#10b981", hover_color="#059669", width=260,
                      height=45, font=("Segoe UI", 15, "bold"), command=self.add_crop).pack(pady=20)

        self.inventory_frame = ctk.CTkScrollableFrame(frame, fg_color="white", corner_radius=15, border_width=1,
                                                      border_color="#e2e8f0")
        self.inventory_frame.pack(side="right", fill="both", expand=True)
        self.load_inventory()

    def setup_weather_frame(self):
        frame = ctk.CTkFrame(self.main_content, fg_color="transparent")
        self.frames["⛅ Weather & Market"] = frame

        weather_card = ctk.CTkFrame(frame, fg_color="#0ea5e9", corner_radius=15, height=150)
        weather_card.pack(fill="x", pady=(0, 20))
        weather_card.pack_propagate(False)
        ctk.CTkLabel(weather_card, text="🌤️ Current Weather: Dhaka", font=("Segoe UI", 24, "bold"),
                     text_color="white").pack(pady=(20, 5))
        ctk.CTkLabel(weather_card, text="28°C | Mostly Sunny | Humidity: 65%", font=("Segoe UI", 16),
                     text_color="white").pack()

        market_card = ctk.CTkFrame(frame, fg_color="white", corner_radius=15, border_width=1, border_color="#e2e8f0")
        market_card.pack(fill="both", expand=True)
        ctk.CTkLabel(market_card, text="📈 Wholesale Market Prices (পাইকারি বাজার)", font=("Segoe UI", 18, "bold"),
                     text_color="#0f172a").pack(pady=20)

        search_frame = ctk.CTkFrame(market_card, fg_color="transparent")
        search_frame.pack(fill="x", padx=40)
        ctk.CTkEntry(search_frame, placeholder_text="Search wholesale crop prices...", width=300).pack(side="left",
                                                                                                       padx=10)
        ctk.CTkButton(search_frame, text="Search Price", fg_color="#3b82f6").pack(side="left")

        list_frame = ctk.CTkFrame(market_card, fg_color="#f8fafc", corner_radius=10)
        list_frame.pack(fill="both", expand=True, padx=40, pady=20)
        prices = ["🍅 Tomato: Tk 20-25 /kg", "🥔 Potato: Tk 35-40 /kg", "🧅 Onion: Tk 80-90 /kg",
                  "🌶️ Green Chili: Tk 120-140 /kg"]
        for p in prices:
            ctk.CTkLabel(list_frame, text=p, font=("Segoe UI", 16)).pack(anchor="w", padx=20, pady=10)

    def setup_orders_frame(self):
        self.frames["📜 Orders & Reviews"] = ctk.CTkScrollableFrame(self.main_content, fg_color="white",
                                                                   corner_radius=15, border_width=1,
                                                                   border_color="#e2e8f0")

    # --- FUNCTIONS (IMAGE, ADD, DELETE) ---
    def select_image(self):
        self.image_path = filedialog.askopenfilename(title="Select Image",
                                                     filetypes=[("Image Files", "*.png *.jpg *.jpeg")])
        if self.image_path:
            self.img_btn.configure(text="✔️ Image Added", fg_color="#10b981")

    def add_crop(self):
        name = self.name_entry.get().strip()
        try:
            qty = float(self.qty_entry.get())
            price = float(self.price_entry.get())
            new_crop = Crop(farmer_id=getattr(self.user, 'id', 1), name=name, category=self.cat_var.get(), stock_kg=qty,
                            price_per_kg=price, image_path=self.image_path)
            self.db.add(new_crop)
            self.db.commit()

            self.name_entry.delete(0, 'end');
            self.qty_entry.delete(0, 'end');
            self.price_entry.delete(0, 'end')
            self.image_path = ""
            self.img_btn.configure(text="🖼️ Add Image", fg_color="#475569")
            self.load_inventory()
            messagebox.showinfo("Success", "Crop added to inventory!")
        except:
            messagebox.showerror("Error", "Please check your inputs.")

    def load_inventory(self):
        for widget in self.inventory_frame.winfo_children(): widget.destroy()
        crops = self.db.query(Crop).filter(Crop.farmer_id == getattr(self.user, 'id', 1)).order_by(Crop.id.desc()).all()

        for crop in crops:
            card = ctk.CTkFrame(self.inventory_frame, fg_color="#f8fafc", corner_radius=10, border_width=1,
                                border_color="#e2e8f0")
            card.pack(fill="x", padx=15, pady=8)

            if crop.image_path and os.path.exists(crop.image_path):
                try:
                    pil_img = Image.open(crop.image_path)
                    ctk_img = ctk.CTkImage(light_image=pil_img, dark_image=pil_img, size=(60, 60))
                    ctk.CTkLabel(card, image=ctk_img, text="").pack(side="left", padx=15, pady=10)
                except:
                    ctk.CTkLabel(card, text="🌾", font=("Segoe UI", 30)).pack(side="left", padx=15, pady=10)
            else:
                ctk.CTkLabel(card, text="🌾", font=("Segoe UI", 30)).pack(side="left", padx=15, pady=10)

            info = f"{crop.name} ({crop.category})\nStock: {crop.stock_kg} kg | Tk {crop.price_per_kg}/kg"
            ctk.CTkLabel(card, text=info, font=("Segoe UI", 15, "bold"), justify="left").pack(side="left", padx=10)

            ctk.CTkButton(card, text="🗑️ Delete", fg_color="#ef4444", hover_color="#dc2626", width=80,
                          command=lambda c=crop: self.delete_crop(c)).pack(side="right", padx=20)

    def delete_crop(self, crop):
        if messagebox.askyesno("Confirm", f"Delete {crop.name} from stock?"):
            self.db.delete(crop)
            self.db.commit()
            self.load_inventory()

    def load_orders(self):
        frame = self.frames["📜 Orders & Reviews"]
        for widget in frame.winfo_children(): widget.destroy()
        ctk.CTkLabel(frame, text="Customer Orders & Feedback", font=("Segoe UI", 20, "bold"),
                     text_color="#0f172a").pack(pady=10, anchor="w", padx=20)

        # Only show orders for THIS farmer's crops
        orders = self.db.query(Order).join(Crop).filter(Crop.farmer_id == getattr(self.user, 'id', 1)).order_by(
            Order.id.desc()).all()

        if not orders:
            ctk.CTkLabel(frame, text="No orders received yet.", font=("Segoe UI", 15)).pack(pady=30)
            return

        for o in orders:
            card = ctk.CTkFrame(frame, fg_color="#f8fafc", border_width=1, border_color="#e2e8f0", corner_radius=10)
            card.pack(fill="x", padx=20, pady=8)
            crop_name = o.crop.name if o.crop else "Deleted"
            date_str = o.order_date.strftime("%d %b %Y, %I:%M %p") if o.order_date else "Unknown"

            badge = "[PRE-ORDER]" if "Pre-Order" in str(o.status) else "[REGULAR]"
            info = f"📦 {crop_name} ({o.quantity} kg) {badge}\n📅 Ordered on: {date_str} | Paid: Tk {o.total_price} ({o.payment_method})"
            ctk.CTkLabel(card, text=info, font=("Segoe UI", 14), justify="left").pack(side="left", padx=20, pady=15)

            if "Reviewed:" in str(o.status):
                review_card = ctk.CTkFrame(card, fg_color="#fef3c7", corner_radius=5)
                review_card.pack(side="right", padx=20, pady=10)
                ctk.CTkLabel(review_card, text=f"Buyer Feedback:\n{o.status}", font=("Segoe UI", 12, "bold"),
                             text_color="#b45309", justify="left").pack(padx=10, pady=5)
            else:
                ctk.CTkLabel(card, text="⏳ No review yet", font=("Segoe UI", 12), text_color="#94a3b8").pack(
                    side="right", padx=20)

    # --- POPUPS ---
    def show_notifications(self):
        self.notif_modal = ctk.CTkToplevel(self)
        self.notif_modal.title("Smart Alerts")
        self.notif_modal.geometry("380x450")
        self.notif_modal.attributes("-topmost", True)
        self.notif_modal.grab_set()

        ctk.CTkLabel(self.notif_modal, text="🔔 Alerts", font=("Segoe UI", 18, "bold")).pack(pady=15)

        scroll = ctk.CTkScrollableFrame(self.notif_modal, fg_color="transparent")
        scroll.pack(fill="both", expand=True, padx=10, pady=10)

        notifs = self.db.query(Notification).filter(Notification.user_id == getattr(self.user, 'id', 1)).order_by(
            Notification.id.desc()).limit(15).all()

        if not notifs:
            ctk.CTkLabel(scroll, text="No new alerts.", font=("Segoe UI", 14)).pack(pady=20)
        else:
            for n in notifs:
                color = "#0f172a" if n.is_read == 0 else "#64748b"  # Dark if unread
                ctk.CTkLabel(scroll, text=n.message, text_color=color,
                             font=("Segoe UI", 13, "bold" if n.is_read == 0 else "normal"), wraplength=330,
                             justify="left").pack(pady=8, anchor="w")
                n.is_read = 1
            self.db.commit()
            self.load_alerts_count()

    def show_chat_modal(self):
        self.msg_btn.configure(text="💬 Messages", fg_color="#f97316")
        self.chat_modal = ctk.CTkToplevel(self)
        self.chat_modal.title("Customer Inquiries & Reply")
        self.chat_modal.geometry("450x500")
        self.chat_modal.attributes("-topmost", True)
        self.chat_modal.grab_set()

        ctk.CTkLabel(self.chat_modal, text="💬 Live Chat with Buyers", font=("Segoe UI", 16, "bold")).pack(pady=10)
        chat_box = ctk.CTkTextbox(self.chat_modal, width=400, height=350)
        chat_box.pack(pady=10)
        chat_box.insert("0.0",
                        "Buyer (Tanjila) (21:40):\nদাম কি কমানো যাবে?\n\nBuyer (Belal) (10:15):\nAre these organic?\n")

        entry_frame = ctk.CTkFrame(self.chat_modal, fg_color="transparent")
        entry_frame.pack(fill="x", padx=20, pady=5)
        ctk.CTkEntry(entry_frame, placeholder_text="Type reply or use voice...", width=280).pack(side="left")
        ctk.CTkButton(entry_frame, text="🎤", width=40, fg_color="#9b59b6").pack(side="left", padx=5)
        ctk.CTkButton(entry_frame, text="Send", width=60, fg_color="#10b981").pack(side="left")

    def show_pin_modal(self):
        self.pin_modal = ctk.CTkToplevel(self)
        self.pin_modal.title("Security")
        self.pin_modal.geometry("300x200")
        self.pin_modal.attributes("-topmost", True)
        self.pin_modal.grab_set()
        ctk.CTkLabel(self.pin_modal, text="Enter New PIN:", font=("Segoe UI", 14, "bold")).pack(pady=20)
        ctk.CTkEntry(self.pin_modal, show="*", width=200).pack(pady=10)
        ctk.CTkButton(self.pin_modal, text="Save PIN", fg_color="#10b981",
                      command=lambda: [messagebox.showinfo("Success", "PIN Saved", parent=self.pin_modal),
                                       self.pin_modal.destroy()]).pack()

    def verify_pin_and_switch(self):
        self.v_pin_modal = ctk.CTkToplevel(self)
        self.v_pin_modal.title("Security Check")
        self.v_pin_modal.geometry("300x200")
        self.v_pin_modal.attributes("-topmost", True)
        self.v_pin_modal.grab_set()
        ctk.CTkLabel(self.v_pin_modal, text="Enter PIN to switch:", font=("Segoe UI", 14, "bold")).pack(pady=20)
        pin_entry = ctk.CTkEntry(self.v_pin_modal, show="*", width=200)
        pin_entry.pack(pady=10)

        def check_pin():
            if pin_entry.get() != "":
                self.v_pin_modal.destroy();
                self.db.close();
                self.destroy()
                from views.buyer_dashboard import BuyerDashboard
                BuyerDashboard(self.master, self.user)
            else:
                messagebox.showerror("Error", "Enter a valid PIN", parent=self.v_pin_modal)

        ctk.CTkButton(self.v_pin_modal, text="Verify", fg_color="#3b82f6", command=check_pin).pack()

    def logout(self):
        self.db.close();
        self.destroy()
        from views.login import LoginApp
        LoginApp(self.master)