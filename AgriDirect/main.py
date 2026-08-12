import customtkinter as ctk
from views.login import LoginApp


class AgriDirectApp(ctk.CTk):
    def __init__(self):
        super().__init__()
        # এই লাইনটি আপনার ছবির বাম দিকের ওপরের কোণার লেখার মতো করা হয়েছে
        self.title("AgriDirect - Farm-to-Table")
        self.geometry("950x650")

        ctk.set_appearance_mode("System")
        ctk.set_default_color_theme("green")

        self.load_login_view()

    def load_login_view(self):
        for widget in self.winfo_children():
            widget.destroy()

        login_view = LoginApp(self)
        login_view.place(relx=0.5, rely=0.5, anchor="center")


if __name__ == "__main__":
    app = AgriDirectApp()
    app.mainloop()