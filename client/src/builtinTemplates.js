// Built-in letter templates (HTML + plain text).

const LETTER_TEMPLATES = [
  {
    label: '- premium templates -',
    subject: '', html: '', text: '',
  },
  {
    label: 'Welcome / Onboarding',
    subject: 'Welcome aboard, [Firstname] - your account is ready',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="background:linear-gradient(135deg,#0f172a,#1e3a8a);padding:32px 28px;border-radius:12px 12px 0 0">
    <div style="color:#ffffff;font-size:22px;font-weight:700">Welcome, [Firstname]</div>
    <div style="color:#93c5fd;font-size:13px;margin-top:6px">Your account at [Company] is ready</div>
  </div>
  <div style="border:1px solid #e5e7eb;border-top:none;padding:28px;border-radius:0 0 12px 12px">
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">Hi [Firstname],</p>
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">Your workspace is live. Everything you need to get started is below - most teams are up and running in under ten minutes.</p>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0"><tr><td style="background:#2563eb;border-radius:8px"><a href="++rbc_url++" style="display:inline-block;padding:13px 30px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px">Get started</a></td></tr></table>
    <p style="font-size:13px;color:#6b7280;line-height:1.7;margin:0">If the button doesn't work, copy this link: ++rbc_url++</p>
    <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
    <p style="font-size:12px;color:#9ca3af;margin:0">Questions? Just reply to this email - a real person reads it.</p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nYour account is ready. Get started: ++rbc_url++\n\nQuestions? Just reply.`,
  },

  {
    label: 'Invoice / Receipt',
    subject: 'Your invoice from [Company] - ref ++rbc_number6++',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="padding:28px;border-bottom:2px solid #111827">
    <div style="font-size:20px;font-weight:800">[Company]</div>
    <div style="font-size:13px;color:#6b7280">Invoice</div>
  </div>
  <div style="padding:28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin-bottom:24px">
      <tr><td style="color:#6b7280;padding:6px 0">Bill to</td><td style="text-align:right;font-weight:600">[Firstname] [Lastname]<br><span style="color:#6b7280;font-weight:400">[~EMail~]</span></td></tr>
      <tr><td style="color:#6b7280;padding:6px 0">Invoice #</td><td style="text-align:right">++rbc_number6++-++rbc_randstring++</td></tr>
      <tr><td style="color:#6b7280;padding:6px 0">Date</td><td style="text-align:right">++rbc_date++</td></tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:8px;font-size:14px">
      <tr style="background:#f9fafb"><td style="padding:10px 14px;font-weight:600">Description</td><td style="padding:10px 14px;font-weight:600;text-align:right">Amount</td></tr>
      <tr><td style="padding:12px 14px">Professional services</td><td style="padding:12px 14px;text-align:right">$1,250.00</td></tr>
      <tr><td style="padding:12px 14px">Add-ons</td><td style="padding:12px 14px;text-align:right">$350.00</td></tr>
      <tr style="border-top:2px solid #111827"><td style="padding:12px 14px;font-weight:700">Total due</td><td style="padding:12px 14px;text-align:right;font-weight:800;font-size:16px">$1,600.00</td></tr>
    </table>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px auto"><tr><td style="background:#111827;border-radius:8px"><a href="++rbc_url++" style="display:inline-block;padding:13px 30px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px">Pay now</a></td></tr></table>
    <p style="font-size:12px;color:#9ca3af;text-align:center;margin:0">Questions about this invoice? Reply to this email.</p>
  </div>
</div>`,
    text: `Invoice ++rbc_number6++-++rbc_randstring++\n\nBill to: [Firstname] [Lastname] <[~EMail~]>\nProfessional services: $1,250.00\nAdd-ons: $350.00\nTOTAL DUE: $1,600.00\nPay: ++rbc_url++`,
  },
  {
    label: 'Follow-up / Bump',
    subject: 'Re: [Firstname] - quick follow-up',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="padding:28px">
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">Hi [Firstname],</p>
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">Bumping this to the top of your inbox - just in case it got buried.</p>
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">The short version: we can have this done for you by <strong>++rbc_date++</strong>, and there's still room in this month's schedule.</p>
    <p style="font-size:15px;line-height:1.7;margin:0 0 24px">Want me to lock in a slot? Reply YES and I'll send the details.</p>
    <p style="font-size:13px;color:#6b7280;margin:0">- The [Company] team</p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nBumping this - short version: we can have it done by ++rbc_date++. Reply YES and I'll send details.\n\n- [Company]`,
  },
  {
    label: 'Newsletter',
    subject: 'Your digest - [Firstname]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="background:#0f172a;padding:28px;text-align:center;border-radius:12px 12px 0 0">
    <div style="color:#ffffff;font-size:22px;font-weight:800">[Company] Digest</div>
    <div style="color:#94a3b8;font-size:12px;margin-top:4px">++rbc_date++ · for [Firstname]</div>
  </div>
  <div style="border:1px solid #e5e7eb;border-top:none;padding:24px 28px;border-radius:0 0 12px 12px">
    <div style="margin-bottom:24px"><div style="font-size:17px;font-weight:700;margin-bottom:6px">Story one headline</div><p style="font-size:14px;line-height:1.7;color:#4b5563;margin:0">Two or three sentences of teaser copy that makes the reader click through to the full piece.</p><a href="++rbc_url++" style="font-size:13px;color:#2563eb">Read more →</a></div>
    <div style="margin-bottom:24px"><div style="font-size:17px;font-weight:700;margin-bottom:6px">Story two headline</div><p style="font-size:14px;line-height:1.7;color:#4b5563;margin:0">Second item summary goes here, kept short and punchy.</p><a href="++rbc_url++" style="font-size:13px;color:#2563eb">Read more →</a></div>
    <div><div style="font-size:17px;font-weight:700;margin-bottom:6px">Story three headline</div><p style="font-size:14px;line-height:1.7;color:#4b5563;margin:0">Third item summary. Vary the topics to keep it fresh.</p><a href="++rbc_url++" style="font-size:13px;color:#2563eb">Read more →</a></div>
    <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
    <p style="font-size:12px;color:#9ca3af;text-align:center;margin:0"><a href="++rbc_url++" style="color:#9ca3af">View in browser</a> · <a href="[AbmeldeLink]" style="color:#9ca3af">Unsubscribe</a></p>
  </div>
</div>`,
    text: `[Company] Digest - ++rbc_date++\n\n1. Story one headline - ++rbc_url++\n2. Story two headline - ++rbc_url++\n3. Story three headline - ++rbc_url++\n\nUnsubscribe: [AbmeldeLink]`,
  },
  {
    label: 'RFQ / Quote Request',
    subject: 'Request for quotation - [Firstname] / [Company]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="padding:28px;border-bottom:2px solid #0f766e">
    <div style="font-size:20px;font-weight:800;color:#0f766e">Request for Quotation</div>
    <div style="font-size:13px;color:#6b7280;margin-top:4px">Ref RFQ-++rbc_number6++ · ++rbc_date++</div>
  </div>
  <div style="padding:28px">
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">Dear [Firstname],</p>
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">We are sourcing proposals for an upcoming project and your company came recommended. Could you share your best pricing and lead time for the scope below?</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:8px;font-size:14px;margin:16px 0">
      <tr style="background:#f0fdfa"><td style="padding:10px 14px;font-weight:600">Item</td><td style="padding:10px 14px;font-weight:600">Qty</td><td style="padding:10px 14px;font-weight:600;text-align:right">Target date</td></tr>
      <tr><td style="padding:12px 14px">Item description one</td><td style="padding:12px 14px">10</td><td style="padding:12px 14px;text-align:right">++rbc_date++</td></tr>
      <tr><td style="padding:12px 14px">Item description two</td><td style="padding:12px 14px">5</td><td style="padding:12px 14px;text-align:right">++rbc_date++</td></tr>
    </table>
    <p style="font-size:15px;line-height:1.7;margin:0 0 20px">Please reply with your quotation, payment terms and any questions - we'd like to decide by end of week.</p>
    <p style="font-size:13px;color:#6b7280;margin:0">Regards,<br><strong>[Name]</strong><br>[Company] · [~EMail~]</p>
  </div>
</div>`,
    text: `Dear [Firstname],\n\nRequest for quotation - Ref RFQ-++rbc_number6++ (++rbc_date++)\n\nScope:\n- Item one ×10\n- Item two ×5\n\nPlease reply with pricing, terms and lead time.`,
  },
  {
    label: 'Meeting Request',
    subject: 'Quick call? - [Firstname] / [Company]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="padding:28px">
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">Hi [Firstname],</p>
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">I'd love to set up 20 minutes to walk you through what we're doing at [Company] - I think there's a real fit with what you're building.</p>
    <p style="font-size:15px;line-height:1.7;margin:0 0 20px">Does <strong>++rbc_date++</strong> work? I'm flexible Thursday and Friday afternoon if not.</p>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr><td style="background:#0f766e;border-radius:8px"><a href="++rbc_url++" style="display:inline-block;padding:12px 28px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px">Pick a time</a></td></tr></table>
    <p style="font-size:13px;color:#6b7280;margin:0">Or just reply with a couple of slots that suit you.</p>
    <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
    <p style="font-size:13px;color:#6b7280;margin:0">[Name] · [Company] · [~EMail~]</p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\n20-minute call about [Company]? Does ++rbc_date++ work - or reply with slots.\n\n[Name] · [~EMail~]`,
  },
  {
    label: 'Payment Reminder',
    subject: 'Friendly reminder - invoice ++rbc_number6++ due ++rbc_date++',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="padding:28px">
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">Hi [Firstname],</p>
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">Just a friendly nudge - invoice <strong>++rbc_number6++-++rbc_randstring++</strong> for <strong>$1,600.00</strong> is due <strong>++rbc_date++</strong>.</p>
    <p style="font-size:15px;line-height:1.7;margin:0 0 20px">If it's already been taken care of, ignore this - and thanks again for the business.</p>
    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#111827;border-radius:8px"><a href="++rbc_url++" style="display:inline-block;padding:13px 30px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px">Pay invoice</a></td></tr></table>
    <p style="font-size:13px;color:#6b7280;margin:20px 0 0">Questions? Reply here or call us directly.</p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nReminder: invoice ++rbc_number6++-++rbc_randstring++ ($1,600.00) due ++rbc_date++.\nPay: ++rbc_url++`,
  },
  {
    label: 'Proposal / Estimate',
    subject: 'Your proposal from [Company] - [Firstname]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="background:linear-gradient(135deg,#111827,#312e81);padding:30px 28px;border-radius:12px 12px 0 0">
    <div style="color:#ffffff;font-size:20px;font-weight:800">Proposal for [Firstname]</div>
    <div style="color:#a5b4fc;font-size:13px;margin-top:6px">Prepared by [Company] · valid until ++rbc_date++</div>
  </div>
  <div style="border:1px solid #e5e7eb;border-top:none;padding:28px;border-radius:0 0 12px 12px">
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">Hi [Firstname],</p>
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">Attached is our proposal covering the scope we discussed. Here's the headline:</p>
    <div style="background:#f9fafb;border-left:4px solid #4f46e5;padding:16px 20px;margin:0 0 20px;font-size:14px;line-height:1.7">
      <strong>Investment:</strong> $4,800 one-time<br>
      <strong>Timeline:</strong> 3 weeks from kickoff<br>
      <strong>Includes:</strong> setup, training, 30-day support
    </div>
    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#4f46e5;border-radius:8px"><a href="++rbc_url++" style="display:inline-block;padding:13px 30px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px">Review proposal</a></td></tr></table>
    <p style="font-size:13px;color:#6b7280;margin:20px 0 0">Happy to jump on a call and walk through any of it.</p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nProposal from [Company] - Investment $4,800, 3-week timeline.\nReview: ++rbc_url++`,
  },
  {
    label: 'Appointment Confirmation',
    subject: 'Confirmed: your appointment ++rbc_date++ ++rbc_time++',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="padding:28px;text-align:center">
    <div style="width:56px;height:56px;background:#dcfce7;border-radius:50%;margin:0 auto 16px;line-height:56px;font-size:26px">✓</div>
    <div style="font-size:20px;font-weight:800;margin-bottom:4px">You're booked, [Firstname]</div>
    <div style="font-size:14px;color:#6b7280">Appointment confirmed</div>
  </div>
  <div style="border:1px solid #e5e7eb;border-radius:12px;padding:24px;margin:0 28px 28px;text-align:center">
    <div style="font-size:24px;font-weight:800;color:#0f766e">++rbc_date++</div>
    <div style="font-size:15px;color:#4b5563;margin-top:4px">++rbc_time++</div>
    <div style="font-size:13px;color:#9ca3af;margin-top:8px">with the [Company] team</div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px auto 0"><tr><td style="background:#0f766e;border-radius:8px"><a href="++rbc_url++" style="display:inline-block;padding:11px 26px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:13px">Add to calendar</a></td></tr></table>
  </div>
  <p style="font-size:12px;color:#9ca3af;text-align:center;margin:0 28px 24px">Need to reschedule? Just reply to this email.</p>
</div>`,
    text: `Confirmed, [Firstname] - appointment ++rbc_date++ at ++rbc_time++ with [Company].\nReschedule: reply to this email.`,
  },
  {
    label: 'Order Confirmation',
    subject: 'Order confirmed - ref ++rbc_number6++',
    html: `<div style="font-family:Georgia,'Times New Roman',serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:32px 28px;border-bottom:1px solid #ddd">
    <div style="font-size:19px;font-weight:bold">[Company]</div>
    <div style="font-size:12px;color:#777;margin-top:2px">Order confirmation</div>
  </div>
  <div style="padding:28px">
    <p style="font-size:14px;line-height:1.8;margin:0 0 16px">Hi [Firstname],</p>
    <p style="font-size:14px;line-height:1.8;margin:0 0 16px">Thanks for your order. We've received it and it's being processed - you'll get a shipping update once it leaves our warehouse.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #ddd;font-size:13px;margin:18px 0">
      <tr style="background:#f5f5f5"><td style="padding:8px 12px;font-weight:bold">Order ref</td><td style="padding:8px 12px;text-align:right">++rbc_number6++-++rbc_randstring++</td></tr>
      <tr><td style="padding:8px 12px">Placed</td><td style="padding:8px 12px;text-align:right">++rbc_date++ ++rbc_time++</td></tr>
      <tr><td style="padding:8px 12px">Ships to</td><td style="padding:8px 12px;text-align:right">[Firstname] [Lastname]</td></tr>
    </table>
    <p style="font-size:13px;color:#555;line-height:1.7;margin:0">Questions about the order? Just reply - it comes straight to us.</p>
    <hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
    <p style="font-size:12px;color:#999;margin:0">[Company] · [~EMail~]</p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nOrder confirmed - ref ++rbc_number6++-++rbc_randstring++ (placed ++rbc_date++).\nYou'll get a shipping update shortly.`,
  },
  {
    label: 'Shipping / Delivery Notice',
    subject: 'Your shipment is on its way - ref ++rbc_number6++',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px;border-bottom:2px solid #444">
    <div style="font-size:18px;font-weight:bold">Shipment update</div>
    <div style="font-size:12px;color:#777;margin-top:2px">Ref ++rbc_number6++-++rbc_randstring++</div>
  </div>
  <div style="padding:28px">
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Hi [Firstname],</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Good news - your package shipped today and is out for delivery. Expected arrival: <strong>++rbc_date++</strong>.</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 20px">Track it here: <a href="++rbc_url++" style="color:#0645ad">++rbc_url++</a></p>
    <p style="font-size:13px;color:#555;line-height:1.7;margin:0">Someone needs to be available to sign, or you can redirect delivery from the tracking page.</p>
    <hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
    <p style="font-size:12px;color:#999;margin:0">[Company] Customer Service · [~EMail~]</p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nYour shipment (ref ++rbc_number6++-++rbc_randstring++) shipped today - expected ++rbc_date++.\nTrack: ++rbc_url++`,
  },
  {
    label: 'Service Recovery / Apology',
    subject: 'Sorry about ++rbc_date++ - and what we are doing about it',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px">
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Hi [Firstname],</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">I'm writing personally about the delay you experienced. There's no good excuse - we missed our own deadline and that's on us.</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Here's what we've done: the job is now assigned to a senior team member, you'll get daily updates until it's done, and I've applied a credit to your account for the inconvenience.</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 20px">If you'd rather talk it through, call me directly - my number is below. I want to make this right.</p>
    <p style="font-size:14px;line-height:1.7;margin:0">[Name]<br><span style="color:#777;font-size:13px">[Company] · [~EMail~]</span></p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nSorry about the delay - we missed our deadline and that's on us.\nThe job is reassigned, you'll get daily updates, and I've credited your account.\nCall me directly if you'd rather talk: [Name] · [~EMail~]`,
  },
  {
    label: 'Contract / Agreement',
    subject: 'Agreement for signature - [Company] / [Firstname]',
    html: `<div style="font-family:Georgia,'Times New Roman',serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px;border-bottom:1px solid #ddd">
    <div style="font-size:18px;font-weight:bold">Service Agreement</div>
    <div style="font-size:12px;color:#777;margin-top:2px">Between [Company] and [Firstname] [Lastname] · ++rbc_date++</div>
  </div>
  <div style="padding:28px">
    <p style="font-size:14px;line-height:1.8;margin:0 0 14px">Dear [Firstname],</p>
    <p style="font-size:14px;line-height:1.8;margin:0 0 14px">Please find the agreement for the work we discussed. Key terms are summarized below - the full document is attached.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #ddd;font-size:13px;margin:18px 0">
      <tr><td style="padding:8px 12px;border-bottom:1px solid #eee"><strong>Scope</strong></td><td style="padding:8px 12px;border-bottom:1px solid #eee;text-align:right">As discussed</td></tr>
      <tr><td style="padding:8px 12px;border-bottom:1px solid #eee"><strong>Term</strong></td><td style="padding:8px 12px;border-bottom:1px solid #eee;text-align:right">12 months</td></tr>
      <tr><td style="padding:8px 12px"><strong>Fee</strong></td><td style="padding:8px 12px;text-align:right">Per attached schedule</td></tr>
    </table>
    <p style="font-size:14px;line-height:1.8;margin:0 0 20px">You can review and sign electronically here: <a href="++rbc_url++" style="color:#0645ad">++rbc_url++</a></p>
    <p style="font-size:14px;line-height:1.8;margin:0">Let me know if any clause needs clarification before you sign.</p>
    <hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
    <p style="font-size:12px;color:#999;margin:0">[Name] · [Company] · [~EMail~]</p>
  </div>
</div>`,
    text: `Dear [Firstname],\n\nService agreement attached - scope as discussed, 12-month term, fee per schedule.\nReview & sign: ++rbc_url++`,
  },
  {
    label: 'Partnership / Intro',
    subject: 'Quick intro - [Company] × [Firstname]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px">
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Hi [Firstname],</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">I came across [Company] while researching partners in your space - what you're doing with ++rbc_domain1++ caught my eye.</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">We help companies like yours with [short description of offering]. I think there's a clean fit - happy to send a one-pager if useful.</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 20px">Worth a 15-minute call next week? I can work around your schedule.</p>
    <p style="font-size:14px;line-height:1.7;margin:0">Best,<br><strong>[Name]</strong><br><span style="color:#777;font-size:13px">[Company] · [~EMail~]</span></p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nCame across [Company] - liked what you're doing. We help with [offering]; think there's a fit.\nWorth 15 minutes next week?\n\n[Name] · [~EMail~]`,
  },
  {
    label: 'Review / Testimonial Request',
    subject: 'How did we do? - [Firstname]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px">
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Hi [Firstname],</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Your project wrapped up recently and I'd genuinely value your honest feedback - good or bad.</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 20px">It takes about two minutes: <a href="++rbc_url++" style="color:#0645ad">++rbc_url++</a></p>
    <p style="font-size:13px;color:#555;line-height:1.7;margin:0">If anything fell short, tell me directly - I'd rather hear it from you than find out later.</p>
    <hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
    <p style="font-size:12px;color:#999;margin:0">[Name] · [Company] · [~EMail~]</p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nHow did we do? Honest feedback welcome - takes 2 min: ++rbc_url++`,
  },

  {
    label: 'Event Invitation',
    subject: 'You are invited - [event name], ++rbc_date++',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;color:#222">
  <div style="background:#1f2937;padding:34px 28px;text-align:center">
    <div style="color:#fff;font-size:20px;font-weight:bold;letter-spacing:.5px">You're invited</div>
    <div style="color:#d1d5db;font-size:14px;margin-top:6px">[event name] · hosted by [Company]</div>
  </div>
  <div style="border:1px solid #ddd;border-top:none;padding:28px;text-align:center">
    <div style="font-size:26px;font-weight:bold;margin-bottom:4px">++rbc_date++</div>
    <div style="font-size:15px;color:#444">++rbc_time++</div>
    <div style="font-size:13px;color:#777;margin:8px 0 24px">[venue or video link]</div>
    <a href="++rbc_url++" style="display:inline-block;background:#1f2937;color:#fff;padding:12px 32px;text-decoration:none;font-weight:bold;font-size:14px">RSVP</a>
    <p style="font-size:12px;color:#999;margin:24px 0 0">Hi [Firstname] - spots are limited, RSVP by ++rbc_date++.</p>
  </div>
</div>`,
    text: `You're invited - [event name]\n\n++rbc_date++ at ++rbc_time++ · [venue]\nRSVP: ++rbc_url++`,
  },
  {
    label: 'Party with Friends',
    subject: 'You’re invited - Dinner Party with Friends and Family',
    html: `<div style="margin:0;padding:0;background:#f4efe7;font-family:Georgia,'Times New Roman',serif;color:#2b1c13">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efe7;padding:28px 12px">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#fffdfa;border:1px solid #e6d3c8;border-radius:14px;overflow:hidden">
        <tr><td style="padding:22px 28px 14px;text-align:center;border-bottom:1px solid #eee3d8">
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:700;letter-spacing:.34em;color:#a06659;text-transform:uppercase">Rubicon invites</div>
        </td></tr>
        <tr><td style="padding:30px 36px 8px;text-align:center">
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;letter-spacing:.28em;color:#8a7a6a;text-transform:uppercase">Event invitation</div>
          <h1 style="margin:14px 0 10px;font-size:32px;line-height:1.18;font-weight:400;color:#2b1c13">Dinner Party with<br>Friends and Family</h1>
          <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#7a6a5c">An evening of good food, easy conversation, and the people who matter.</p>
        </td></tr>
        <tr><td style="padding:18px 36px 0;text-align:center">
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;font-weight:700;letter-spacing:.12em;color:#2b1c13;text-transform:uppercase">++rbc_date++</div>
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#7a6a5c;margin-top:6px">++rbc_time++ · [venue or video link]</div>
        </td></tr>
        <tr><td style="padding:22px 36px 0;text-align:center">
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto"><tr>
            <td style="background:#a06659;border-radius:999px"><a href="++rbc_url++" style="display:inline-block;padding:13px 34px;font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:700;letter-spacing:.16em;color:#fffdfa;text-decoration:none;text-transform:uppercase">View the card</a></td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:20px 36px 6px;text-align:center">
          <a href="++rbc_url++" style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#a06659;text-decoration:underline">Add to calendar</a>
          <span style="color:#cbb8a9;padding:0 8px">·</span>
          <a href="++rbc_url++" style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#a06659;text-decoration:underline">View guest list</a>
        </td></tr>
        <tr><td style="padding:22px 36px 26px;text-align:center;border-top:1px solid #eee3d8">
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:.14em;color:#8a7a6a;text-transform:uppercase">Hosted by [Company]</div>
          <p style="margin:8px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#7a6a5c">Hi [Firstname] - we saved you a seat. RSVP by ++rbc_date++.</p>
        </td></tr>
      </table>
      <div style="font-family:Arial,Helvetica,sans-serif;font-size:10px;color:#9a8d80;padding:14px 0 0">Sent with care · ++rbc_year++</div>
    </td></tr>
  </table>
</div>`,
    text: `You’re invited - Dinner Party with Friends and Family\n\n++rbc_date++ at ++rbc_time++\n[venue or video link]\n\nView the card: ++rbc_url++\nAdd to calendar: ++rbc_url++\nView guest list: ++rbc_url++\n\nHosted by [Company]\nHi [Firstname] - we saved you a seat. RSVP by ++rbc_date++.`,
  },
  {
    label: 'Party with Friends - Card Image',
    subject: 'Dinner Party with Friends and Family',
    html: `<div style="margin:0;padding:0;background:#f4efe7;font-family:Arial,Helvetica,sans-serif;color:#000">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efe7;padding:28px 12px">
    <tr><td align="center">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:640px;max-width:640px;background:#ffffff;border:1px solid #e6d3c8">
        <tr><td align="center" style="padding:28px 24px 18px">
          <img src="https://assets.ppassets.com/p-69G8k8ua1ap7K5g75VdPn9/flyer/email_templates/original" width="112" alt="Paperless Post" style="display:block;border:0;width:112px;height:auto">
        </td></tr>
        <tr><td align="center" style="padding:0 60px 24px">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="border-bottom:1px solid #000;padding:0 0 2px"><a href="++rbc_url++" style="font-size:12px;font-weight:bold;letter-spacing:2.6px;color:#000;text-decoration:none;text-transform:uppercase">View the card</a></td>
          </tr></table>
        </td></tr>
        <tr><td align="center" style="padding:0 24px 8px">
          <a href="++rbc_url++"><img src="data:image/jpeg;base64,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" width="560" height="512" alt="Dinner Party with Friends and Family" style="display:block;width:100%;max-width:560px;height:auto;border:0"></a>
        </td></tr>
        <tr><td align="center" style="padding:14px 24px 0">
          <div style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.25;color:#000">Dinner Party with Friends and Family</div>
        </td></tr>
        <tr><td align="center" style="padding:18px 24px 0">
          <div style="font-size:16px;line-height:1.5;color:#000">++rbc_date++</div>
          <div style="font-size:16px;line-height:1.5;color:#000">++rbc_time++ · [venue or video link]</div>
          <div style="font-size:16px;line-height:1.5;margin-top:8px"><a href="++rbc_url++" style="color:#000;text-decoration:underline">Add to calendar</a></div>
        </td></tr>
        <tr><td align="center" style="padding:20px 24px 0">
          <div style="font-size:16px;font-weight:bold;line-height:1.6;color:#000">Guest List</div>
          <div style="font-size:16px;line-height:1.5;margin-top:8px"><a href="++rbc_url++" style="color:#000;text-decoration:underline">View guest list</a></div>
        </td></tr>
        <tr><td align="center" style="padding:24px 24px 12px">
          <img src="https://assets.ppassets.com/p-1AwNH0fKgrImgY7kqtPGO0/flyer/email_templates/original" width="112" alt="Paperless Post" style="display:block;border:0;width:112px;height:auto">
        </td></tr>
      </table>
    </td></tr>
  </table>
</div>`,
    text: `Paperless Post\n\nView the card: ++rbc_url++\n\nEvent Invitation\nDinner Party with Friends and Family\n\n++rbc_date++\n++rbc_time++ · [venue or video link]\nAdd to calendar: ++rbc_url++\n\nGuest List\nView guest list: ++rbc_url++`,
  },
  {
    label: 'Holiday / Office Hours',
    subject: 'Office hours over the holidays - [Company]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px">
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Hi [Firstname],</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Quick heads-up on our holiday schedule so nothing catches you off guard:</p>
    <ul style="font-size:14px;line-height:1.9;color:#333;padding-left:20px;margin:0 0 18px">
      <li><strong>++rbc_date++ – ++rbc_date++:</strong> office closed, limited email monitoring</li>
      <li><strong>++rbc_date++ onwards:</strong> full service resumes</li>
      <li>Urgent issues: reply with URGENT in the subject and it gets escalated</li>
    </ul>
    <p style="font-size:14px;line-height:1.7;margin:0 0 20px">Anything that can't wait, send it now and we'll pick it up first thing back.</p>
    <p style="font-size:14px;line-height:1.7;margin:0">Happy holidays,<br><strong>The [Company] team</strong></p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nHoliday hours: closed ++rbc_date++ – ++rbc_date++. Full service resumes ++rbc_date++.\nUrgent? Reply with URGENT in subject.\n\n- [Company]`,
  },
  {
    label: 'Account Statement',
    subject: 'Your statement - ++rbc_date++ · [Company]',
    html: `<div style="font-family:Georgia,'Times New Roman',serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px;border-bottom:1px solid #ddd">
    <div style="font-size:18px;font-weight:bold">Account statement</div>
    <div style="font-size:12px;color:#777;margin-top:2px">[Firstname] [Lastname] · [~EMail~] · ++rbc_date++</div>
  </div>
  <div style="padding:28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;margin-bottom:20px">
      <tr style="background:#f5f5f5"><td style="padding:8px 12px;font-weight:bold">Date</td><td style="padding:8px 12px;font-weight:bold">Description</td><td style="padding:8px 12px;font-weight:bold;text-align:right">Amount</td></tr>
      <tr><td style="padding:8px 12px">++rbc_date++</td><td style="padding:8px 12px">Service charge</td><td style="padding:8px 12px;text-align:right">$120.00</td></tr>
      <tr><td style="padding:8px 12px">++rbc_date++</td><td style="padding:8px 12px">Add-on service</td><td style="padding:8px 12px;text-align:right">$85.00</td></tr>
      <tr style="border-top:2px solid #222"><td colspan="2" style="padding:8px 12px;font-weight:bold">Balance due</td><td style="padding:8px 12px;text-align:right;font-weight:bold">$205.00</td></tr>
    </table>
    <p style="font-size:14px;line-height:1.7;margin:0">View the full statement online: <a href="++rbc_url++" style="color:#0645ad">++rbc_url++</a></p>
    <hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
    <p style="font-size:12px;color:#999;margin:0">[Company] Billing · [~EMail~]</p>
  </div>
</div>`,
    text: `Statement - ++rbc_date++\n\nService charge $120.00\nAdd-on $85.00\nBalance due: $205.00\nFull statement: ++rbc_url++`,
  },
  {
    label: 'Price Quote / Estimate',
    subject: 'Quote for [Firstname] - valid until ++rbc_date++',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px;border-bottom:2px solid #2c5282">
    <div style="font-size:18px;font-weight:bold;color:#2c5282">Quotation</div>
    <div style="font-size:12px;color:#777;margin-top:2px">Prepared for [Firstname] [Lastname] · ++rbc_date++</div>
  </div>
  <div style="padding:28px">
    <p style="font-size:14px;line-height:1.7;margin:0 0 16px">Hi [Firstname],</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 16px">As requested, here's our pricing for the work discussed:</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #ddd;font-size:13px;margin:16px 0">
      <tr style="background:#ebf2fa"><td style="padding:9px 12px;font-weight:bold">Item</td><td style="padding:9px 12px;font-weight:bold;text-align:right">Price</td></tr>
      <tr><td style="padding:9px 12px">Line item one - description</td><td style="padding:9px 12px;text-align:right">$450.00</td></tr>
      <tr><td style="padding:9px 12px">Line item two - description</td><td style="padding:9px 12px;text-align:right">$780.00</td></tr>
      <tr><td style="padding:9px 12px">Line item three - description</td><td style="padding:9px 12px;text-align:right">$320.00</td></tr>
      <tr style="border-top:2px solid #2c5282"><td style="padding:9px 12px;font-weight:bold">Total</td><td style="padding:9px 12px;text-align:right;font-weight:bold">$1,550.00</td></tr>
    </table>
    <p style="font-size:13px;color:#555;line-height:1.7;margin:0 0 18px">Valid until ++rbc_date++. Payment terms: 50% upfront, balance on completion.</p>
    <a href="++rbc_url++" style="display:inline-block;background:#2c5282;color:#fff;padding:11px 28px;text-decoration:none;font-weight:bold;font-size:13px">Accept quote</a>
    <p style="font-size:13px;color:#555;margin:18px 0 0">Questions on any line? Reply and I'll walk you through it.</p>
  </div>
</div>`,
    text: `Quote for [Firstname] - valid until ++rbc_date++\n\nItem one $450 · Item two $780 · Item three $320\nTOTAL: $1,550.00\nAccept: ++rbc_url++`,
  },
  {
    label: 'Thank You Note',
    subject: 'Thank you - [Firstname]',
    html: `<div style="font-family:Georgia,'Times New Roman',serif;max-width:560px;margin:0 auto;color:#222">
  <div style="padding:36px 32px">
    <p style="font-size:15px;line-height:1.9;margin:0 0 16px">Hi [Firstname],</p>
    <p style="font-size:15px;line-height:1.9;margin:0 0 16px">I just wanted to say thank you. The way you handled [recent thing] made a real difference on our end - it doesn't go unnoticed.</p>
    <p style="font-size:15px;line-height:1.9;margin:0 0 24px">We're lucky to work with people like you. Looking forward to the next project.</p>
    <p style="font-size:15px;line-height:1.9;margin:0">Warmly,<br><strong>[Name]</strong><br><span style="color:#777;font-size:13px">[Company] · [~EMail~]</span></p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nThank you - the way you handled things recently made a real difference.\nLooking forward to next time.\n\n[Name] · [~EMail~]`,
  },
  {
    label: 'NDA / Confidentiality',
    subject: 'NDA for review - [Company] / [Firstname]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px;border-bottom:1px solid #ddd">
    <div style="font-size:18px;font-weight:bold">Non-Disclosure Agreement</div>
    <div style="font-size:12px;color:#777;margin-top:2px">Mutual NDA · prepared ++rbc_date++</div>
  </div>
  <div style="padding:28px">
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Dear [Firstname],</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Ahead of our discussions, I've attached a mutual NDA covering the information we'll share. It's a standard two-way agreement - nothing unusual.</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 20px">Please review and sign at your convenience: <a href="++rbc_url++" style="color:#0645ad">++rbc_url++</a>. Happy to adjust any terms if your legal team has preferences.</p>
    <p style="font-size:14px;line-height:1.7;margin:0">Best,<br><strong>[Name]</strong><br><span style="color:#777;font-size:13px">[Company] · [~EMail~]</span></p>
  </div>
</div>`,
    text: `Dear [Firstname],\n\nMutual NDA attached ahead of our discussions - standard two-way terms.\nReview & sign: ++rbc_url++`,
  },
  {
    label: 'Reference / Recommendation',
    subject: 'Reference for [Firstname] [Lastname]',
    html: `<div style="font-family:Georgia,'Times New Roman',serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:36px 32px">
    <p style="font-size:14px;line-height:1.9;margin:0 0 16px">To whom it may concern,</p>
    <p style="font-size:14px;line-height:1.9;margin:0 0 16px">I am writing to recommend [Firstname] [Lastname], who worked with us at [Company] as [role] from ++rbc_date++ to ++rbc_date++.</p>
    <p style="font-size:14px;line-height:1.9;margin:0 0 16px">During that time [Firstname] consistently [key strength]. What stood out most was [specific example]. I would hire them again without hesitation.</p>
    <p style="font-size:14px;line-height:1.9;margin:0 0 24px">Please feel free to contact me with any questions.</p>
    <p style="font-size:14px;line-height:1.9;margin:0">Sincerely,<br><strong>[Name]</strong><br>[Title], [Company]<br>[~EMail~]</p>
  </div>
</div>`,
    text: `To whom it may concern,\n\nI recommend [Firstname] [Lastname] ([role], ++rbc_date++ – ++rbc_date++). Consistently strong on [strength]; standout example: [example]. Would rehire without hesitation.\n\n[Name] · [~EMail~]`,
  },
  {
    label: 'Deadline / Action Notice',
    subject: 'Action needed by ++rbc_date++ - [Company]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px">
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Hi [Firstname],</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">This is a reminder that we need [the thing - e.g. signed agreement, updated details, payment] from you by <strong>++rbc_date++</strong> to keep everything on schedule.</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 20px">It takes about five minutes: <a href="++rbc_url++" style="color:#0645ad">++rbc_url++</a></p>
    <p style="font-size:13px;color:#555;line-height:1.7;margin:0">If the deadline is a problem, let me know and we'll find another option - just don't let it slip silently.</p>
    <hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
    <p style="font-size:12px;color:#999;margin:0">[Name] · [Company] · [~EMail~]</p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nNeed [item] from you by ++rbc_date++ to stay on schedule.\nTakes 5 min: ++rbc_url++\nIssues? Just reply.`,
  },
  {
    label: 'Job Application Follow-up',
    subject: 'Following up - application for [position]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px">
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Dear Hiring Manager,</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">I applied for the [position] role on ++rbc_date++ (ref ++rbc_number6++) and wanted to follow up on my application.</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">I've attached my updated CV and portfolio. I'm particularly drawn to [specific reason related to company], and I'd welcome the chance to discuss how my experience with [relevant skill] could contribute.</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 20px">Happy to make time for a call at your convenience.</p>
    <p style="font-size:14px;line-height:1.7;margin:0">Thank you for your consideration,<br><strong>[Firstname] [Lastname]</strong><br><span style="color:#777;font-size:13px">[~EMail~] · [portfolio/LinkedIn]</span></p>
  </div>
</div>`,
    text: `Dear Hiring Manager,\n\nFollowing up on my application for [position] (ref ++rbc_number6++, applied ++rbc_date++). CV + portfolio attached. Drawn to [reason]; happy to discuss [skill].\n\n[Firstname] [Lastname] · [~EMail~]`,
  },
  {
    label: 'Product Update',
    subject: 'What we shipped this month - [Company]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;color:#222">
  <div style="padding:30px 28px;border-bottom:1px solid #ddd">
    <div style="font-size:18px;font-weight:bold">Product update</div>
    <div style="font-size:12px;color:#777;margin-top:2px">[Company] · ++rbc_date++</div>
  </div>
  <div style="padding:28px">
    <p style="font-size:14px;line-height:1.7;margin:0 0 14px">Hi [Firstname],</p>
    <p style="font-size:14px;line-height:1.7;margin:0 0 18px">Quick roundup of what changed since last month - mostly things you asked for:</p>
    <ul style="font-size:14px;line-height:1.9;color:#333;padding-left:20px;margin:0 0 18px">
      <li><strong>Faster exports</strong> - reports now generate in seconds, not minutes</li>
      <li><strong>Bulk edits</strong> - update multiple records at once</li>
      <li><strong>Fixed</strong> the sync issue a few of you flagged</li>
    </ul>
    <p style="font-size:14px;line-height:1.7;margin:0 0 18px">Full changelog: <a href="++rbc_url++" style="color:#0645ad">++rbc_url++</a></p>
    <p style="font-size:13px;color:#555;margin:0">Something missing? Reply and tell us - it goes straight to the roadmap.</p>
    <hr style="border:none;border-top:1px solid #ddd;margin:24px 0">
    <p style="font-size:12px;color:#999;margin:0">[Company] Product Team · [~EMail~]</p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nThis month: faster exports, bulk edits, and the sync fix you flagged.\nChangelog: ++rbc_url++`,
  },
  {
    label: 'Voyage Letter',
    subject: 'Your voyage is booked, [Firstname] - ref ++rbc_number6++',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="background:linear-gradient(135deg,#06283d,#0b4f6c 55%,#01baef);padding:34px 30px;border-radius:14px 14px 0 0">
    <div style="color:#bfe9ff;font-size:11px;letter-spacing:.28em;text-transform:uppercase">Voyage confirmation</div>
    <div style="color:#ffffff;font-size:26px;font-weight:800;margin-top:8px">Bon voyage, [Firstname]</div>
    <div style="color:#d7f3ff;font-size:13px;margin-top:6px">[Company] · ref ++rbc_number6++ · issued ++rbc_date++</div>
  </div>
  <div style="border:1px solid #dbeafe;border-top:none;padding:28px;border-radius:0 0 14px 14px;background:#ffffff">
    <p style="font-size:15px;line-height:1.7;margin:0 0 16px">Hi [Firstname],</p>
    <p style="font-size:15px;line-height:1.7;margin:0 0 22px">Your voyage is confirmed. Everything below is ready - all that's left is to pack.</p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e0f2fe;border-radius:10px;font-size:14px;margin-bottom:22px">
      <tr style="background:#f0f9ff"><td style="padding:11px 14px;font-weight:700;color:#0b4f6c">Voyage</td><td style="padding:11px 14px;text-align:right;font-weight:700">++rbc_number6++</td></tr>
      <tr><td style="padding:10px 14px;color:#64748b">Departure</td><td style="padding:10px 14px;text-align:right">++rbc_date++</td></tr>
      <tr><td style="padding:10px 14px;color:#64748b">Route</td><td style="padding:10px 14px;text-align:right">[Origin] → [Destination]</td></tr>
      <tr><td style="padding:10px 14px;color:#64748b">Guests</td><td style="padding:10px 14px;text-align:right">[Firstname] [Lastname]</td></tr>
      <tr><td style="padding:10px 14px;color:#64748b">Cabin / class</td><td style="padding:10px 14px;text-align:right">[Cabin or class]</td></tr>
      <tr style="border-top:1px solid #e0f2fe"><td style="padding:11px 14px;font-weight:700">Boarding</td><td style="padding:11px 14px;text-align:right;font-weight:700;color:#0b4f6c">[Time] · [Port]</td></tr>
    </table>

    <div style="font-size:12px;font-weight:800;letter-spacing:.16em;color:#0b4f6c;margin-bottom:8px">ITINERARY</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin-bottom:24px">
      <tr><td style="padding:8px 0;color:#64748b;width:92px">Day 1</td><td style="padding:8px 0">[Port of call] - embarkation and welcome reception</td></tr>
      <tr><td style="padding:8px 0;color:#64748b">Day 2</td><td style="padding:8px 0">[Port of call] - shore excursion</td></tr>
      <tr><td style="padding:8px 0;color:#64748b">Day 3</td><td style="padding:8px 0">[Port of call] - at leisure</td></tr>
    </table>

    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px"><tr><td style="background:#0b4f6c;border-radius:8px"><a href="++rbc_url++" style="display:inline-block;padding:13px 30px;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px">View full itinerary</a></td></tr></table>
    <p style="font-size:13px;color:#64748b;line-height:1.7;margin:0 0 6px">If the button doesn't work, copy this link: ++rbc_url++</p>
    <hr style="border:none;border-top:1px solid #e0f2fe;margin:22px 0">
    <p style="font-size:12px;color:#94a3b8;margin:0">Questions before you sail? Reply to this email or reach us at [~EMail~].<br>[Company] · <a href="[AbmeldeLink]" style="color:#94a3b8">Unsubscribe</a></p>
  </div>
</div>`,
    text: `Hi [Firstname],\n\nYour voyage is confirmed - ref ++rbc_number6++.\nDeparture: ++rbc_date++\nRoute: [Origin] -> [Destination]\nGuests: [Firstname] [Lastname]\nCabin/class: [Cabin or class]\nBoarding: [Time] · [Port]\n\nItinerary:\nDay 1 - [Port of call], embarkation\nDay 2 - [Port of call], shore excursion\nDay 3 - [Port of call], at leisure\n\nFull itinerary: ++rbc_url++\n\nQuestions? Reply to this email or reach us at [~EMail~].\n[Company]`,
  },
  {
    label: 'Visa Letter - Personal',
    subject: 'Letter of invitation for [Firstname] [Lastname] - visa support',
    html: `<div style="font-family:Georgia,'Times New Roman',serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="padding:30px 32px 18px;border-bottom:2px solid #0f172a">
    <div style="font-size:20px;font-weight:bold;letter-spacing:.4px">LETTER OF INVITATION</div>
    <div style="font-size:12px;color:#6b7280;margin-top:4px">Personal visit - visa support</div>
  </div>
  <div style="padding:26px 32px 30px;font-size:14px;line-height:1.75">
    <div style="color:#374151;margin-bottom:18px">++rbc_date++</div>
    <div style="color:#374151;margin-bottom:20px">To the Visa Officer<br>Embassy / Consulate of [Destination]<br>[Consulate address]</div>
    <p style="margin:0 0 14px">Dear Visa Officer,</p>
    <p style="margin:0 0 14px">I, <strong>[Host name]</strong>, residing at <strong>[Host address]</strong>, am pleased to invite <strong>[Firstname] [Lastname]</strong> to visit me in [Destination] from <strong>[Arrival date]</strong> to <strong>[Departure date]</strong>.</p>
    <p style="margin:0 0 14px">[Firstname] is my <strong>[Relationship]</strong>. The purpose of the visit is <strong>[Purpose of visit]</strong>. During the stay, [Firstname] will be accommodated at [Host address], and I will cover [accommodation / living expenses / both] for the duration of the trip.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #d1d5db;border-radius:6px;font-size:13px;margin:18px 0 20px">
      <tr style="background:#f9fafb"><td style="padding:9px 14px;font-weight:bold;width:42%">Applicant</td><td style="padding:9px 14px">[Firstname] [Lastname]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Date of birth</td><td style="padding:9px 14px">[Date of birth]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Passport number</td><td style="padding:9px 14px">[Passport number]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Nationality</td><td style="padding:9px 14px">[Nationality]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Relationship to host</td><td style="padding:9px 14px">[Relationship]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Purpose of visit</td><td style="padding:9px 14px">[Purpose of visit]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Arrival / departure</td><td style="padding:9px 14px">[Arrival date] - [Departure date]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Address during stay</td><td style="padding:9px 14px">[Host address]</td></tr>
    </table>
    <p style="margin:0 0 14px">I guarantee that [Firstname] [Lastname] will respect the terms of the visa and return to [Home country] before the visa expires. I can be reached at [Host phone] or [~EMail~] for any verification.</p>
    <p style="margin:0 0 22px">Yours faithfully,</p>
    <div style="border-top:1px solid #9ca3af;padding-top:12px;width:280px">
      <div style="font-weight:bold;font-size:15px">[Host name]</div>
      <div style="color:#4b5563">[Host title / relationship]</div>
      <div style="color:#4b5563">[Host phone] · [~EMail~]</div>
      <div style="color:#4b5563">[Host address]</div>
    </div>
    <p style="font-size:11px;color:#6b7280;margin:22px 0 0">Enclosures: copy of host ID / passport, proof of address, and proof of financial support.</p>
  </div>
</div>`,
    text: `LETTER OF INVITATION - personal visit\n\n++rbc_date++\n\nTo the Visa Officer\nEmbassy / Consulate of [Destination]\n[Consulate address]\n\nDear Visa Officer,\n\nI, [Host name], residing at [Host address], am pleased to invite [Firstname] [Lastname] to visit me in [Destination] from [Arrival date] to [Departure date].\n\n[Firstname] is my [Relationship]. The purpose of the visit is [Purpose of visit]. During the stay, [Firstname] will be accommodated at [Host address], and I will cover [accommodation / living expenses / both] for the duration of the trip.\n\nApplicant: [Firstname] [Lastname]\nDate of birth: [Date of birth]\nPassport number: [Passport number]\nNationality: [Nationality]\nRelationship to host: [Relationship]\nPurpose of visit: [Purpose of visit]\nArrival / departure: [Arrival date] - [Departure date]\nAddress during stay: [Host address]\n\nI guarantee that [Firstname] [Lastname] will respect the terms of the visa and return to [Home country] before the visa expires. I can be reached at [Host phone] or [~EMail~] for any verification.\n\nYours faithfully,\n[Host name]\n[Host title / relationship]\n[Host phone] · [~EMail~]\n[Host address]\n\nEnclosures: copy of host ID / passport, proof of address, and proof of financial support.`,
  },
  {
    label: 'Visa Letter - Business',
    subject: 'Business visa invitation for [Firstname] [Lastname] - [Host company]',
    html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937">
  <div style="padding:26px 32px 18px;border-bottom:3px solid #0f172a">
    <div style="font-size:20px;font-weight:800;letter-spacing:.2px">[Host company]</div>
    <div style="font-size:12px;color:#6b7280;margin-top:4px">[Host company address] · [Host company phone] · [~EMail~]</div>
  </div>
  <div style="padding:24px 32px 30px;font-size:14px;line-height:1.75">
    <div style="font-size:12px;font-weight:800;letter-spacing:.16em;color:#0f172a;margin-bottom:14px">BUSINESS INVITATION LETTER</div>
    <div style="color:#374151;margin-bottom:18px">++rbc_date++</div>
    <div style="color:#374151;margin-bottom:20px">To the Visa Officer<br>Embassy / Consulate of [Destination]<br>[Consulate address]</div>
    <p style="margin:0 0 14px">Dear Visa Officer,</p>
    <p style="margin:0 0 14px">On behalf of <strong>[Host company]</strong>, I am pleased to invite <strong>[Firstname] [Lastname]</strong>, <strong>[Job title]</strong> at <strong>[Visitor company]</strong>, to visit our offices in [Destination] for <strong>[Purpose of visit]</strong> from <strong>[Arrival date]</strong> to <strong>[Departure date]</strong>.</p>
    <p style="margin:0 0 14px">The visit is part of our ongoing business relationship and will include [meetings / training / conference / site visit]. [Firstname] will be hosted by [Host name], [Host title], and will stay at [Address during stay].</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #d1d5db;border-radius:6px;font-size:13px;margin:18px 0 20px">
      <tr style="background:#f3f4f6"><td style="padding:9px 14px;font-weight:bold;width:42%">Applicant</td><td style="padding:9px 14px">[Firstname] [Lastname]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Job title</td><td style="padding:9px 14px">[Job title]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Passport number</td><td style="padding:9px 14px">[Passport number]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Nationality</td><td style="padding:9px 14px">[Nationality]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Employer</td><td style="padding:9px 14px">[Visitor company]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Purpose of visit</td><td style="padding:9px 14px">[Purpose of visit]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Arrival / departure</td><td style="padding:9px 14px">[Arrival date] - [Departure date]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Address during stay</td><td style="padding:9px 14px">[Address during stay]</td></tr>
      <tr><td style="padding:9px 14px;font-weight:bold">Financial responsibility</td><td style="padding:9px 14px">[Host company / visitor company / shared]</td></tr>
    </table>
    <p style="margin:0 0 14px">[Host company] confirms that [Firstname] [Lastname] remains employed and will return to [Visitor company] at the end of the visit. We can be reached at [Host company phone] or [~EMail~] for any verification.</p>
    <p style="margin:0 0 22px">Yours faithfully,</p>
    <div style="border-top:1px solid #9ca3af;padding-top:12px;width:300px">
      <div style="font-weight:bold;font-size:15px">[Host name]</div>
      <div style="color:#4b5563">[Host title]</div>
      <div style="color:#4b5563">[Host company]</div>
      <div style="color:#4b5563">[Host company phone] · [~EMail~]</div>
    </div>
    <p style="font-size:11px;color:#6b7280;margin:22px 0 0">Enclosures: copy of host ID, company registration, and proof of accommodation.</p>
  </div>
</div>`,
    text: `BUSINESS INVITATION LETTER\n\n[Host company]\n[Host company address] · [Host company phone] · [~EMail~]\n\n++rbc_date++\n\nTo the Visa Officer\nEmbassy / Consulate of [Destination]\n[Consulate address]\n\nDear Visa Officer,\n\nOn behalf of [Host company], I am pleased to invite [Firstname] [Lastname], [Job title] at [Visitor company], to visit our offices in [Destination] for [Purpose of visit] from [Arrival date] to [Departure date].\n\nThe visit is part of our ongoing business relationship and will include [meetings / training / conference / site visit]. [Firstname] will be hosted by [Host name], [Host title], and will stay at [Address during stay].\n\nApplicant: [Firstname] [Lastname]\nJob title: [Job title]\nPassport number: [Passport number]\nNationality: [Nationality]\nEmployer: [Visitor company]\nPurpose of visit: [Purpose of visit]\nArrival / departure: [Arrival date] - [Departure date]\nAddress during stay: [Address during stay]\nFinancial responsibility: [Host company / visitor company / shared]\n\n[Host company] confirms that [Firstname] [Lastname] remains employed and will return to [Visitor company] at the end of the visit. We can be reached at [Host company phone] or [~EMail~] for any verification.\n\nYours faithfully,\n[Host name]\n[Host title]\n[Host company]\n[Host company phone] · [~EMail~]\n\nEnclosures: copy of host ID, company registration, and proof of accommodation.`,
  },
  {
    label: 'Unusual Sign-In Activity',
    subject: 'Unusual sign-in activity attempt',
    html: `<div style="background:#f4f4f4;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e6e6e6">
    <tr><td style="padding:46px 44px 40px;text-align:center">
      <h1 style="margin:0 0 30px;font-size:27px;line-height:1.28;font-weight:400;color:#1668c9">Unusual sign-in activity<br>attempt</h1>
      <p style="margin:0 0 28px;font-size:15px;line-height:1.7;color:#333333">We detected an unusual sign-in attempt for your account <a href="mailto:++rbc_email++" style="color:#1668c9;text-decoration:underline">++rbc_mask_email++</a>.</p>
      <div style="font-size:15px;font-weight:bold;color:#222222;margin:0 0 18px">Sign-in Details</div>
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;font-size:15px;line-height:1.5;color:#222222;text-align:left">
        <tr><td style="padding:9px 0;font-weight:bold;width:150px">Location:</td><td style="padding:9px 0">++rbc_country_asia_africa++</td></tr>
        <tr><td style="padding:9px 0;font-weight:bold">IP Address:</td><td style="padding:9px 0">++rbc_ip++</td></tr>
        <tr><td style="padding:9px 0;font-weight:bold">Date:</td><td style="padding:9px 0">++rbc_date++ ++rbc_time++</td></tr>
        <tr><td style="padding:9px 0;font-weight:bold">Platform:</td><td style="padding:9px 0">Windows</td></tr>
        <tr><td style="padding:9px 0;font-weight:bold">Browser:</td><td style="padding:9px 0">Chrome</td></tr>
      </table>
      <p style="margin:30px 0 0;font-size:15px;line-height:1.8;color:#333333">If this activity was not initiated by you, please cancel attempt right away. But if this was you, then you can safely ignore this email.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0 0"><tr><td align="center" bgcolor="#0b6bcb" style="border-radius:6px"><a href="++rbc_url++" style="display:block;padding:16px 22px;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none">Cancel Attempt Now!</a></td></tr></table>
      <p style="margin:30px 0 0;font-size:12px;line-height:1.7;color:#999999">You are receiving this message because security notifications are enabled for your account.</p>
      <p style="margin:16px 0 0;font-size:11px;color:#b3b3b3"><a href="[AbmeldeLink]" style="color:#b3b3b3;text-decoration:underline">Unsubscribe</a></p>
    </td></tr>
  </table>
</div>`,
    text: `Unusual sign-in activity attempt\n\nWe detected an unusual sign-in attempt for your account ++rbc_mask_email++.\n\nSign-in Details\nLocation: ++rbc_country_asia_africa++\nIP Address: ++rbc_ip++\nDate: ++rbc_date++ ++rbc_time++\nPlatform: Windows\nBrowser: Chrome\n\nIf this activity was not initiated by you, please cancel attempt right away. But if this was you, then you can safely ignore this email.\n\nCancel Attempt Now: ++rbc_url++\n\nYou are receiving this message because security notifications are enabled for your account.\n\nUnsubscribe: [AbmeldeLink]`,
  },


];


export { LETTER_TEMPLATES };
