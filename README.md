# Bhuvaneshwaran: Portfolio

## Run on your computer
1. Install Python 3.10 or newer.
2. In this folder: `pip install -r requirements.txt`
3. Turn on 2-Step Verification for the Gmail account, then create an app password:
   https://support.google.com/accounts/answer/185833
4. Copy `.env.example` to `.env` and paste the app password after `GMAIL_APP_PASSWORD=`.
5. Run `python app.py test` to check email, then `python app.py` and open http://localhost:5000
6. Send a test message and check the Gmail inbox, Sent and Spam folders.

## Put it online (no password needed)
1. On Netlify, drag and drop the `public` folder.
2. Open the published site and send one test message.
3. Open the activation email from FormSubmit (check Spam) and click the activation link.
4. Send another test message and confirm it arrives.

The form tries `app.py` first and uses https://formsubmit.co when it is not available,
so messages sent that way pass through FormSubmit.

To host the Python backend instead, install `requirements.txt`, start with
`gunicorn app:app` and set `GMAIL_APP_PASSWORD` on the host. The host must allow
outbound SMTP on port 465. Render's free web services block it.

Never commit `.env` or share the app password.
