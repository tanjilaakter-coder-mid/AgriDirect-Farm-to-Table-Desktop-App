import customtkinter as ctk
from tkinter import messagebox
from PIL import Image
import os
import database.connection as db_conn
# Notification মডেলটি ইম্পোর্ট করা হলো
from database.models import Crop, Order, Notification


class BuyerDashboard(ctk.CTkFrame):
    def __init__(self, parent, user):
        super().__init__(parent, fg_color="#f0f4f8")
        self.pack(fill="both", expand=True)
        self.user = user
        self.db = db_conn.get_db_session()
        self.cart_items = []

        # --- Top Navigation Bar ---
        nav_bar = ctk.CTkFrame(self, fg_color="#0f172a", corner_radius=0, height=65)
        nav_bar.pack(fill="x")

        ctk.CTkLabel(nav_bar, text="🛒 AgriDirect", font=("Segoe UI", 22, "bold"), text_color="#38bdf8").pack(
            side="left", padx=(25, 5), pady=15)
        ctk.CTkLabel(nav_bar, text="| PRO MARKETPLACE", font=("Segoe UI", 12, "bold"), text_color="#94a3b8").pack(
            side="left")
        ctk.CTkLabel(nav_bar, text=f"Hello, {self.user.name} 👋", font=("Segoe UI", 15), text_color="white").pack(
            side="left", padx=20)

        ctk.CTkButton(nav_bar, text="Logout", fg_color="#ef4444", hover_color="#dc2626", width=80,
                      command=self.logout).pack(side="right", padx=15, pady=15)
        ctk.CTkButton(nav_bar, text="🔄 Switch to Farmer", fg_color="#10b981", hover_color="#059669", width=140,
                      command=self.verify_pin_and_switch).pack(side="right", padx=5)
        ctk.CTkButton(nav_bar, text="🔑 Set PIN", fg_color="#f59e0b", hover_color="#d97706", width=80,
                      command=self.show_pin_modal).pack(side="right", padx=5)

        # Alerts Button
        self.alert_btn = ctk.CTkButton(nav_bar, text="🔔 Alerts (0)", fg_color="#f1c40f", text_color="black",
                                       hover_color="#f39c12", width=100, command=self.show_notifications)
        self.alert_btn.pack(side="right", padx=5)

        self.cart_btn = ctk.CTkButton(nav_bar, text="🛍️ Cart (0)", fg_color="#3b82f6", hover_color="#2563eb", width=100,
                                      command=lambda: self.switch_tab("🛒 My Cart"))
        self.cart_btn.pack(side="right", padx=5)

        # --- Middle Tabs ---
        tab_frame = ctk.CTkFrame(self, fg_color="transparent")
        tab_frame.pack(pady=20)
        self.tab_control = ctk.CTkSegmentedButton(tab_frame, values=["🏪 Marketplace", "🛒 My Cart", "📜 Order History"],
                                                  command=self.switch_tab, selected_color="#3b82f6",
                                                  selected_hover_color="#2563eb", font=("Segoe UI", 13, "bold"))
        self.tab_control.pack()
        self.tab_control.set("🏪 Marketplace")

        # --- Main Content Area ---
        self.main_content = ctk.CTkFrame(self, fg_color="transparent")
        self.main_content.pack(fill="both", expand=True, padx=40, pady=10)

        self.frames = {}
        self.setup_marketplace_frame()
        self.setup_cart_frame()
        self.setup_history_frame()

        self.switch_tab("🏪 Marketplace")
        self.load_alerts_count()  # Load initial notifications count

    def load_alerts_count(self):
        unread = self.db.query(Notification).filter(Notification.user_id == getattr(self.user, 'id', 1),
                                                    Notification.is_read == 0).count()
        if unread > 0:
            self.alert_btn.configure(text=f"🔔 Alerts ({unread})", fg_color="#ef4444", text_color="white")
        else:
            self.alert_btn.configure(text="🔔 Alerts (0)", fg_color="#f1c40f", text_color="black")

    def switch_tab(self, tab_name):
        self.tab_control.set(tab_name)
        for frame in self.frames.values(): frame.pack_forget()
        self.frames[tab_name].pack(fill="both", expand=True)
        if tab_name == "🛒 My Cart": self.load_cart()
        if tab_name == "📜 Order History": self.load_history()

    # --- SETUP FRAMES ---
    def setup_marketplace_frame(self):
        frame = ctk.CTkFrame(self.main_content, fg_color="transparent")
        self.frames["🏪 Marketplace"] = frame

        top_controls = ctk.CTkFrame(frame, fg_color="transparent")
        top_controls.pack(fill="x", pady=5)
        ctk.CTkLabel(top_controls, text="Fresh Farm Products", font=("Segoe UI", 22, "bold"),
                     text_color="#1e293b").pack(side="left")

        self.search_var = ctk.StringVar()
        ctk.CTkButton(top_controls, text="🔍 Search", width=80, fg_color="#3b82f6",
                      command=lambda: self.load_marketplace(self.current_category)).pack(side="right", padx=5)
        ctk.CTkEntry(top_controls, placeholder_text="Search crops...", textvariable=self.search_var, width=220).pack(
            side="right", padx=5)

        cat_frame = ctk.CTkFrame(frame, fg_color="transparent")
        cat_frame.pack(fill="x", pady=10)
        self.current_category = "All"
        self.cat_buttons = {}
        for cat in ["All", "Vegetables", "Fruits", "Grains"]:
            btn = ctk.CTkButton(cat_frame, text=cat, fg_color="#cbd5e1" if cat != "All" else "#475569",
                                text_color="#1e293b" if cat != "All" else "white", width=90,
                                font=("Segoe UI", 12, "bold"), command=lambda c=cat: self.change_category(c))
            btn.pack(side="left", padx=5)
            self.cat_buttons[cat] = btn

        self.market_frame = ctk.CTkScrollableFrame(frame, fg_color="white", corner_radius=15, border_width=1,
                                                   border_color="#e2e8f0")
        self.market_frame.pack(fill="both", expand=True, pady=10)
        self.load_marketplace("All")

    def setup_cart_frame(self):
        frame = ctk.CTkFrame(self.main_content, fg_color="white", corner_radius=15, border_width=1,
                             border_color="#e2e8f0")
        self.frames["🛒 My Cart"] = frame
        self.cart_scroll = ctk.CTkScrollableFrame(frame, fg_color="transparent")
        self.cart_scroll.pack(fill="both", expand=True, padx=20, pady=20)

        self.cart_summary = ctk.CTkFrame(frame, fg_color="#f8fafc", height=80, corner_radius=10)
        self.cart_summary.pack(fill="x", side="bottom", padx=20, pady=20)
        self.cart_summary.pack_propagate(False)
        self.cart_total_lbl = ctk.CTkLabel(self.cart_summary, text="Total: Tk 0.00", font=("Segoe UI", 18, "bold"),
                                           text_color="#0f172a")
        self.cart_total_lbl.pack(side="left", padx=20)
        ctk.CTkButton(self.cart_summary, text="Proceed to Checkout 💳", fg_color="#10b981", hover_color="#059669",
                      font=("Segoe UI", 14, "bold"), width=200, height=45,
                      command=lambda: self.open_checkout(is_preorder=False)).pack(side="right", padx=20)

    def setup_history_frame(self):
        self.frames["📜 Order History"] = ctk.CTkScrollableFrame(self.main_content, fg_color="white", corner_radius=15,
                                                                border_width=1, border_color="#e2e8f0")

    # --- MARKETPLACE & CART LOGIC ---
    def change_category(self, category):
        self.current_category = category
        for cat, btn in self.cat_buttons.items():
            btn.configure(fg_color="#475569" if cat == category else "#cbd5e1",
                          text_color="white" if cat == category else "#1e293b")
        self.load_marketplace(category)

    def load_marketplace(self, category):
        for widget in self.market_frame.winfo_children(): widget.destroy()
        query = self.db.query(Crop)
        if category != "All": query = query.filter(Crop.category == category)
        if self.search_var.get(): query = query.filter(Crop.name.ilike(f"%{self.search_var.get()}%"))
        products = query.all()

        for p in products:
            card = ctk.CTkFrame(self.market_frame, fg_color="#f8fafc", border_width=1, border_color="#e2e8f0",
                                corner_radius=10)
            card.pack(fill="x", pady=8, padx=15)

            info = ctk.CTkFrame(card, fg_color="transparent")
            info.pack(side="left", padx=15, pady=15)

            # --- IMAGE SHOW ---
            if p.image_path and os.path.exists(p.image_path):
                try:
                    pil_img = Image.open(p.image_path)
                    ctk_img = ctk.CTkImage(light_image=pil_img, dark_image=pil_img, size=(50, 50))
                    ctk.CTkLabel(info, image=ctk_img, text="").pack(side="left", padx=(0, 15))
                except:
                    pass

            details = ctk.CTkFrame(info, fg_color="transparent")
            details.pack(side="left")
            ctk.CTkLabel(details, text=f"🌿 {p.name}", font=("Segoe UI", 17, "bold"), text_color="#0f172a").pack(
                anchor="w")
            stock_text = f"Stock: {p.stock_kg} kg" if p.stock_kg > 0 else "Out of Stock (Available for Pre-order)"
            stock_color = "#64748b" if p.stock_kg > 0 else "#ef4444"
            ctk.CTkLabel(details, text=f"{stock_text} | Verified Farmer ☑", font=("Segoe UI", 12),
                         text_color=stock_color).pack(anchor="w")

            actions = ctk.CTkFrame(card, fg_color="transparent")
            actions.pack(side="right", padx=20, pady=10)
            ctk.CTkLabel(actions, text=f"Tk {p.price_per_kg} /kg", font=("Segoe UI", 16, "bold"),
                         text_color="#10b981").pack(side="top", anchor="e", pady=(0, 5))

            btns = ctk.CTkFrame(actions, fg_color="transparent")
            btns.pack(side="bottom")
            ctk.CTkButton(btns, text="💬 Chat", fg_color="#f59e0b", hover_color="#d97706", width=60, height=32,
                          command=self.show_chat_modal).pack(side="left", padx=5)

            ctk.CTkButton(btns, text="📅 Pre-Order", fg_color="#8b5cf6", hover_color="#7c3aed", width=80, height=32,
                          command=lambda prod=p: self.open_direct_checkout(prod, is_preorder=True)).pack(side="left",
                                                                                                         padx=5)

            if p.stock_kg > 0:
                ctk.CTkButton(btns, text="🛒 Add to Cart", fg_color="#3b82f6", hover_color="#2563eb", width=90,
                              height=32, command=lambda prod=p: self.add_to_cart(prod)).pack(side="left")

    def add_to_cart(self, product):
        self.qty_modal = ctk.CTkToplevel(self)
        self.qty_modal.title("Select Quantity")
        self.qty_modal.geometry("350x220")
        self.qty_modal.attributes("-topmost", True)
        self.qty_modal.grab_set()

        ctk.CTkLabel(self.qty_modal, text=f"Add {product.name} to Cart", font=("Segoe UI", 16, "bold")).pack(pady=20)
        qty_entry = ctk.CTkEntry(self.qty_modal, width=200, justify="center")
        qty_entry.insert(0, "1")
        qty_entry.pack(pady=10)

        def confirm_add():
            try:
                q = float(qty_entry.get())
                if q > product.stock_kg or q <= 0:
                    messagebox.showerror("Error", "Invalid quantity!", parent=self.qty_modal)
                    return
                self.cart_items.append({"product": product, "qty": q})
                self.cart_btn.configure(text=f"🛍️ Cart ({len(self.cart_items)})")
                self.qty_modal.destroy()
                messagebox.showinfo("Success", f"{product.name} added to cart!")
            except:
                messagebox.showerror("Error", "Enter a valid number", parent=self.qty_modal)

        ctk.CTkButton(self.qty_modal, text="Confirm", fg_color="#10b981", width=200, height=35,
                      command=confirm_add).pack(pady=10)

    def load_cart(self):
        for widget in self.cart_scroll.winfo_children(): widget.destroy()
        if not self.cart_items:
            ctk.CTkLabel(self.cart_scroll, text="Your cart is empty. Please add items from Marketplace.",
                         font=("Segoe UI", 15), text_color="#64748b").pack(pady=50)
            self.cart_total_lbl.configure(text="Total: Tk 0.00")
            return

        total_price = 0
        for i, item in enumerate(self.cart_items):
            p = item["product"]
            q = item["qty"]
            item_total = p.price_per_kg * q
            total_price += item_total

            card = ctk.CTkFrame(self.cart_scroll, fg_color="#f8fafc", border_width=1, border_color="#e2e8f0")
            card.pack(fill="x", pady=5)
            ctk.CTkLabel(card, text=f"🌿 {p.name}", font=("Segoe UI", 15, "bold")).pack(side="left", padx=15, pady=15)
            ctk.CTkLabel(card, text=f"{q} kg x Tk {p.price_per_kg} = Tk {item_total}", font=("Segoe UI", 14)).pack(
                side="left", padx=15)

            def remove_item(index=i):
                self.cart_items.pop(index)
                self.cart_btn.configure(text=f"🛍️ Cart ({len(self.cart_items)})")
                self.load_cart()

            ctk.CTkButton(card, text="❌ Remove", fg_color="#ef4444", width=70, command=remove_item).pack(side="right",
                                                                                                         padx=15)

        self.cart_total_lbl.configure(text=f"Total: Tk {total_price:.2f}")

    def open_direct_checkout(self, product, is_preorder=False):
        self.qty_modal = ctk.CTkToplevel(self)
        self.qty_modal.title("Pre-Order Quantity")
        self.qty_modal.geometry("350x220")
        self.qty_modal.attributes("-topmost", True)
        self.qty_modal.grab_set()

        ctk.CTkLabel(self.qty_modal, text=f"Advance Pre-Order: {product.name}", font=("Segoe UI", 15, "bold")).pack(
            pady=20)
        qty_entry = ctk.CTkEntry(self.qty_modal, width=200, justify="center")
        qty_entry.insert(0, "1")
        qty_entry.pack(pady=10)

        def proceed():
            try:
                q = float(qty_entry.get())
                self.qty_modal.destroy()
                self.cart_items = [{"product": product, "qty": q}]
                self.open_checkout(is_preorder=True)
            except:
                messagebox.showerror("Error", "Enter a valid number", parent=self.qty_modal)

        ctk.CTkButton(self.qty_modal, text="Proceed to Payment", fg_color="#8b5cf6", width=200, height=35,
                      command=proceed).pack(pady=10)

    # --- UNIFIED CHECKOUT & PAYMENT ---
    def open_checkout(self, is_preorder=False):
        if not self.cart_items:
            messagebox.showwarning("Empty Cart", "Please add items to cart first.")
            return

        self.pay_modal = ctk.CTkToplevel(self)
        title = "Advance Pre-Order Payment" if is_preorder else "Secure Payment Gateway"
        self.pay_modal.title(title)
        self.pay_modal.geometry("500x650")
        self.pay_modal.attributes("-topmost", True)
        self.pay_modal.grab_set()

        total = sum((item["qty"] * item["product"].price_per_kg) for item in self.cart_items)

        header_color = "#8b5cf6" if is_preorder else "#10b981"
        ctk.CTkLabel(self.pay_modal, text=f"Total Payable: Tk {total:.2f}", font=("Segoe UI", 22, "bold"),
                     text_color=header_color).pack(pady=(20, 10))

        form_frame = ctk.CTkFrame(self.pay_modal, fg_color="transparent")
        form_frame.pack(fill="both", expand=True, padx=40)

        ctk.CTkLabel(form_frame, text="👤 Full Name:", font=("Segoe UI", 12, "bold")).pack(anchor="w", pady=(10, 2))
        name_entry = ctk.CTkEntry(form_frame, placeholder_text=self.user.name, height=35)
        name_entry.insert(0, self.user.name)
        name_entry.pack(fill="x")

        ctk.CTkLabel(form_frame, text="📞 Phone Number:", font=("Segoe UI", 12, "bold")).pack(anchor="w", pady=(10, 2))
        phone_entry = ctk.CTkEntry(form_frame, placeholder_text="e.g. 017XXXXXXX", height=35)
        phone_entry.pack(fill="x")

        ctk.CTkLabel(form_frame, text="📍 Delivery Address:", font=("Segoe UI", 12, "bold")).pack(anchor="w",
                                                                                                 pady=(10, 2))
        addr_entry = ctk.CTkEntry(form_frame, placeholder_text="House No, Road, Area, City", height=35)
        addr_entry.pack(fill="x")

        ctk.CTkLabel(form_frame, text="💳 Select Payment Method:", font=("Segoe UI", 12, "bold")).pack(anchor="w",
                                                                                                      pady=(15, 5))
        pay_var = ctk.StringVar(value="bKash")
        pay_frame = ctk.CTkFrame(form_frame, fg_color="transparent")
        pay_frame.pack(fill="x")
        for m in ["bKash", "Nagad", "Bank", "Cash"]:
            ctk.CTkRadioButton(pay_frame, text=m, variable=pay_var, value=m, fg_color="#3b82f6",
                               font=("Segoe UI", 12)).pack(side="left", padx=10, pady=5)

        def confirm_payment():
            if not phone_entry.get() or not addr_entry.get():
                messagebox.showerror("Error", "Please fill in Phone and Address!", parent=self.pay_modal)
                return

            try:
                buyer_id = getattr(self.user, 'id', 1)
                status_note = "Pre-Order" if is_preorder else "Pending"

                for item in self.cart_items:
                    p = item["product"]
                    q = item["qty"]
                    tot = p.price_per_kg * q
                    new_order = Order(buyer_id=buyer_id, crop_id=p.id, quantity=q, total_price=tot,
                                      payment_method=pay_var.get(), status=status_note)
                    self.db.add(new_order)

                    if not is_preorder:
                        p.stock_kg -= q

                        # --- AUTO NOTIFICATION SYSTEM ---
                    # 1. Notify Buyer
                    b_notif = Notification(user_id=buyer_id,
                                           message=f"✔ Order Confirmed: {q}kg {p.name} (Tk {tot}) via {pay_var.get()}")
                    self.db.add(b_notif)

                    # 2. Notify Farmer
                    f_notif = Notification(user_id=p.farmer_id,
                                           message=f"🛒 New Order! {self.user.name} bought {q}kg {p.name} (Tk {tot})")
                    self.db.add(f_notif)

                self.db.commit()
                self.load_alerts_count()  # Update buyer's alert count immediately

                self.cart_items.clear()
                self.cart_btn.configure(text="🛍️ Cart (0)")
                success_msg = "Advance Pre-Order Placed!" if is_preorder else "Payment Successful! Orders Placed."
                messagebox.showinfo("Success", success_msg, parent=self.pay_modal)
                self.pay_modal.destroy()
                self.switch_tab("📜 Order History")
            except Exception as e:
                self.db.rollback()
                messagebox.showerror("Error", f"Transaction Failed: {e}", parent=self.pay_modal)

        btn_text = "Confirm Pre-Order 📅" if is_preorder else "Confirm Payment 💳"
        ctk.CTkButton(self.pay_modal, text=btn_text, fg_color=header_color, font=("Segoe UI", 15, "bold"), height=45,
                      command=confirm_payment).pack(fill="x", padx=40, pady=20)

    # --- HISTORY, DELETE & REVIEW ---
    def load_history(self):
        for widget in self.frames["📜 Order History"].winfo_children(): widget.destroy()
        ctk.CTkLabel(self.frames["📜 Order History"], text="My Order History", font=("Segoe UI", 20, "bold"),
                     text_color="#0f172a").pack(pady=10, anchor="w", padx=20)

        orders = self.db.query(Order).filter(Order.buyer_id == getattr(self.user, 'id', 1)).order_by(
            Order.id.desc()).all()
        if not orders:
            ctk.CTkLabel(self.frames["📜 Order History"], text="No order history found.", font=("Segoe UI", 15)).pack(
                pady=30)
            return

        for o in orders:
            card = ctk.CTkFrame(self.frames["📜 Order History"], fg_color="#f8fafc", border_width=1,
                                border_color="#e2e8f0", corner_radius=10)
            card.pack(fill="x", padx=20, pady=8)
            crop_name = o.crop.name if o.crop else "Deleted Product"
            date_str = o.order_date.strftime("%d %b %Y, %I:%M %p") if o.order_date else "Unknown Date"

            badge = "[PRE-ORDER]" if "Pre-Order" in str(o.status) else "[REGULAR]"
            info = f"📦 {crop_name} ({o.quantity} kg) {badge}\n📅 {date_str} | 💳 Tk {o.total_price} via {o.payment_method}"
            ctk.CTkLabel(card, text=info, font=("Segoe UI", 14), justify="left").pack(side="left", padx=20, pady=15)

            btn_frame = ctk.CTkFrame(card, fg_color="transparent")
            btn_frame.pack(side="right", padx=20)

            ctk.CTkButton(btn_frame, text="⭐ Review", fg_color="#f59e0b", hover_color="#d97706", width=80,
                          command=lambda ord=o: self.show_review_modal(ord)).pack(side="left", padx=5)
            ctk.CTkButton(btn_frame, text="🗑️ Delete", fg_color="#ef4444", hover_color="#dc2626", width=80,
                          command=lambda ord=o: self.delete_order_history(ord)).pack(side="left", padx=5)

    def delete_order_history(self, order):
        if messagebox.askyesno("Confirm Delete", "Are you sure you want to delete this order history?"):
            self.db.delete(order)
            self.db.commit()
            self.load_history()

    def show_review_modal(self, order):
        self.rev_modal = ctk.CTkToplevel(self)
        self.rev_modal.title("Rate Product")
        self.rev_modal.geometry("350x320")
        self.rev_modal.attributes("-topmost", True)
        self.rev_modal.grab_set()

        ctk.CTkLabel(self.rev_modal, text="Rate Your Experience", font=("Segoe UI", 18, "bold")).pack(pady=20)
        star_var = ctk.StringVar(value="⭐⭐⭐⭐⭐ 5 - Excellent")
        ctk.CTkComboBox(self.rev_modal,
                        values=["⭐⭐⭐⭐⭐ 5 - Excellent", "⭐⭐⭐⭐ 4 - Good", "⭐⭐⭐ 3 - Average", "⭐⭐ 2 - Poor"],
                        variable=star_var, width=250).pack(pady=10)

        comment = ctk.CTkEntry(self.rev_modal, placeholder_text="Write your review here...", width=250)
        comment.pack(pady=10)

        def submit_review():
            order.status = f"Reviewed: {star_var.get()[:1]} Stars - {comment.get()}"
            self.db.commit()
            messagebox.showinfo("Success", "Review Submitted Successfully!", parent=self.rev_modal)
            self.rev_modal.destroy()

        ctk.CTkButton(self.rev_modal, text="Submit Review", fg_color="#10b981", width=250, height=40,
                      command=submit_review).pack(pady=15)

    # --- GENERAL POPUPS ---
    def show_notifications(self):
        self.notif_modal = ctk.CTkToplevel(self)
        self.notif_modal.title("Notifications")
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
                n.is_read = 1  # Mark as read
            self.db.commit()
            self.load_alerts_count()

    def show_chat_modal(self):
        self.chat_modal = ctk.CTkToplevel(self)
        self.chat_modal.title("Direct Chat")
        self.chat_modal.geometry("450x500")
        self.chat_modal.attributes("-topmost", True)
        self.chat_modal.grab_set()
        ctk.CTkLabel(self.chat_modal, text="💬 Live Chat with Farmer", font=("Segoe UI", 16, "bold")).pack(pady=10)
        chat_box = ctk.CTkTextbox(self.chat_modal, width=400, height=350);
        chat_box.pack(pady=10)
        chat_box.insert("0.0", "You (21:40):\nদাম কি কমানো যাবে?\n\nFarmer (21:41):\nYes, fresh stock available.\n")
        entry_frame = ctk.CTkFrame(self.chat_modal, fg_color="transparent")
        entry_frame.pack(fill="x", padx=20, pady=5)
        ctk.CTkEntry(entry_frame, placeholder_text="Type or use voice...", width=280).pack(side="left")
        ctk.CTkButton(entry_frame, text="Send", width=80, fg_color="#3b82f6").pack(side="right")

    def show_pin_modal(self):
        self.pin_modal = ctk.CTkToplevel(self)
        self.pin_modal.title("Set PIN")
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
                from views.farmer_dashboard import FarmerDashboard
                FarmerDashboard(self.master, self.user)
            else:
                messagebox.showerror("Error", "Enter a valid PIN", parent=self.v_pin_modal)

        ctk.CTkButton(self.v_pin_modal, text="Verify", fg_color="#3b82f6", command=check_pin).pack()

    def logout(self):
        self.db.close();
        self.destroy()
        from views.login import LoginApp
        LoginApp(self.master)