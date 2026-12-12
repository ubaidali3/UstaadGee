/*
 * UstaadBid legal documents (content + metadata).
 *
 * IMPORTANT
 *  - These documents are a working draft written for UstaadBid's actual business model. They MUST be reviewed and
 *    approved by a qualified Pakistani lawyer before public launch.
 *  - Anything inside [[double square brackets]] is a placeholder for information the business has not supplied
 *    (it is rendered highlighted). Replace every placeholder before launch.
 *  - Versions/dates here must match backend/src/config/legal.js. When you change a document's text, bump
 *    `version` and `lastUpdated` in BOTH files; users are then asked to accept the new version.
 *
 * Inline markup used in strings:  **bold**   [[placeholder]]   {{doc_type}} -> link to another legal document
 */

export const SERVICE_TERMS_VERSION = '1.0';

export const COMPANY = {
  name: 'UstaadBid',
  legalName: 'UstadGee.com',
  address: '[[Official business address]]',
  email: '[[Official support email]]',
  phone: '[[Contact number]]',
  registration: '[[Registered business details (e.g. registration / NTN number)]]',
};

export const LEGAL_META = {
  terms: {
    path: '/terms',
    short: 'Terms & Conditions',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  customer_agreement: {
    path: '/customer-agreement',
    short: 'Customer Agreement',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  technician_agreement: {
    path: '/technician-agreement',
    short: 'Technician Agreement',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  privacy: {
    path: '/privacy',
    short: 'Privacy Policy',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  cancellation: {
    path: '/cancellation-policy',
    short: 'Cancellation Policy',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  warranty: {
    path: '/warranty-policy',
    short: 'Warranty Policy',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
  refund_payment: {
    path: '/refund-payment-policy',
    short: 'Refund and Payment Policy',
    version: '1.0',
    effectiveDate: '2026-11-30',
    lastUpdated: '2026-11-30',
  },
};

// Documents that must be accepted at registration (the server enforces the same lists).
export const REQUIRED_BY_ROLE = {
  customer: ['terms', 'customer_agreement', 'privacy'],
  technician: ['terms', 'technician_agreement', 'privacy'],
};

export const acceptancePayload = (role) =>
  REQUIRED_BY_ROLE[role].map((type) => ({ type, version: LEGAL_META[type].version }));

const CONTACT = [
  'Questions about this document can be sent to {{support}}.',
  {
    list: [
      'Business name: ' + COMPANY.legalName,
      'Address: ' + COMPANY.address,
      'Email: ' + COMPANY.email,
      'Phone: ' + COMPANY.phone,
      'Registration: ' + COMPANY.registration,
    ],
  },
];

export const LEGAL_DOCS = {
  /* ------------------------------------------------------------------ TERMS ------------------------------------------------------------------ */
  terms: {
    title: 'Terms & Conditions',
    summary:
      'The rules for using UstaadBid, how the marketplace works, and who is responsible for what.',
    sections: [
      {
        heading: 'About UstaadBid and these Terms',
        body: [
          'UstaadBid is an online marketplace, operated by ' +
            COMPANY.legalName +
            ' (“UstaadBid”, “we”, “us”), that connects customers who need home repairs with independent technicians in Pakistan.',
          'By creating an account or using UstaadBid you agree to these Terms & Conditions. They apply together with the {{customer_agreement}} (for customers) or the {{technician_agreement}} (for technicians), the {{privacy}}, the {{cancellation}}, the {{warranty}} and the {{refund_payment}}. If you do not agree, please do not use UstaadBid.',
        ],
      },
      {
        heading: 'Our role: a marketplace, not a repair company',
        body: [
          'Please read this section carefully. It explains who does what.',
          {
            list: [
              'UstaadBid provides a platform where customers and technicians can find each other, compare offers, message, record bookings and warranties, and report problems.',
              'Technicians are **independent service providers**. They are not employees, agents, partners or representatives of UstaadBid.',
              'The agreement for the actual repair is **between the customer and the technician**.',
              'Technicians are responsible for their own workmanship, professional conduct, negligence and the way they deliver the service.',
              'UstaadBid does not perform repair services, does not supervise how a technician works, and does not guarantee the quality, price, timing or outcome of any repair.',
            ],
          },
          {
            callout:
              'This does not take away responsibilities that UstaadBid itself has under the law. Nothing in these Terms excludes or limits liability that cannot lawfully be excluded or limited, including liability for UstaadBid’s own negligence, fraud or breach of statutory obligations.',
          },
        ],
      },
      {
        heading: 'Eligibility and your account',
        body: [
          {
            list: [
              'You must be at least 18 years old and able to enter into a binding agreement.',
              'You must give accurate information when you register and keep it up to date.',
              'Each person may hold one account. Do not share your account or let someone else use it.',
              'Every sign-in needs your password and a one-time code sent to your email. Keep both private. You are responsible for activity on your account, and you should tell us promptly if you think it has been misused.',
            ],
          },
        ],
      },
      {
        heading: 'How UstaadBid works',
        body: [
          {
            list: [
              'A customer posts a repair request, or books a technician directly.',
              'Approved technicians send bids (a price, an estimated time and a warranty period), or accept a direct booking and state their price and warranty.',
              'When a bid is accepted, or a technician accepts a direct booking, the booking is confirmed. Before a booking is confirmed, the customer and the technician are each shown a summary of the service terms (service, work, price, additional charges, warranty, cancellation and property damage responsibility) and must confirm them.',
              'The technician does the work. The customer confirms when the repair is finished.',
              'The customer pays the technician directly, in cash, after the work is done. See the {{refund_payment}}.',
              'The technician records a warranty where one was agreed, and the customer can leave a review.',
            ],
          },
        ],
      },
      {
        heading: 'Technician verification',
        body: [
          'Technicians must be approved by the UstaadBid team before they can bid or accept bookings. Approval is based on the profile information they provide. [[Business to confirm and describe the checks actually carried out, for example identity document review.]]',
          {
            callout:
              'Verification is not a guarantee of a technician’s skill, honesty or future performance, and it is not insurance. Customers should use their own judgement, for example by reading reviews and agreeing the price and work clearly before work starts.',
          },
        ],
      },
      {
        heading: 'Prices, additional work and payment',
        body: [
          {
            list: [
              'The price and warranty are agreed between the customer and the technician before work starts.',
              'A technician must ask for the customer’s approval before doing any additional work or adding any charge, and the customer is not required to pay for additional work they did not approve.',
              'Payment is made directly to the technician, in cash, after the work is completed. UstaadBid does not currently collect, hold or process payments for repairs.',
            ],
          },
          'More detail is in the {{refund_payment}}.',
        ],
      },
      {
        heading: 'Property damage',
        body: [
          'This section explains what happens if something in a customer’s home is damaged during a job.',
          {
            list: [
              '**Technician responsibility.** If a technician damages a customer’s home, electrical system, plumbing, appliances, furniture or other property because of negligence, misconduct, unauthorised work, or failure to exercise reasonable care, the technician may be held responsible for that damage.',
              '**Customer disclosure.** Customers must tell the technician, before work starts, about any known hazards (for example faulty wiring, gas smells, leaks near electrical points or unstable structures) and any pre-existing damage in the area where work will be done.',
              '**Reporting.** Customers and technicians should report property damage through UstaadBid as soon as reasonably possible, using “Report a problem” on the booking, and should describe what happened and attach photographs where they can.',
              '**Evidence.** Relevant evidence, photographs, booking records, warranty records and messages may be reviewed by the UstaadBid team when a report is made.',
              '**How responsibility is decided.** Responsibility depends on the facts of each case and the applicable law. UstaadBid does not decide fault in a way that binds a court, and it does not prevent anyone from using the remedies the law gives them.',
              '**UstaadBid’s position.** UstaadBid acts as a marketplace facilitator. It does not automatically assume financial responsibility for damage caused by independent technicians, and it does not provide insurance or promise compensation. It can review reports, record outcomes, encourage a fair resolution and take action on accounts.',
            ],
          },
          {
            callout:
              'Nothing in this section excludes liability that cannot lawfully be excluded, including UstaadBid’s own negligence or statutory obligations.',
          },
        ],
      },
      {
        heading: 'Warranties and cancellations',
        body: [
          'Warranties are given by technicians for their own work and are recorded on UstaadBid. See the {{warranty}}.',
          'Customers and technicians can cancel a booking before work starts. See the {{cancellation}}.',
        ],
      },
      {
        heading: 'Reviews and content you provide',
        body: [
          {
            list: [
              'Reviews, messages, photos and descriptions must be honest, lawful and your own to share. Do not post anything defamatory, abusive, discriminatory or private about other people.',
              'You keep ownership of what you upload. You give UstaadBid permission to store and display it as needed to run the platform (for example showing your repair photos to technicians, or your work photos on your technician profile).',
            ],
          },
        ],
      },
      {
        heading: 'Acceptable use',
        body: [
          'You must not use UstaadBid to:',
          {
            list: [
              'commit fraud, theft or harassment, or threaten or abuse anyone;',
              'give false identity, skill, location or job information;',
              'demand payment in advance, or charge amounts that were not agreed;',
              'misuse the report system, post fake reviews, or manipulate ratings;',
              'scrape, copy or interfere with the platform, or try to access other people’s accounts or data;',
              'break any law that applies to you.',
            ],
          },
        ],
      },
      {
        heading: 'Complaints and disputes between users',
        body: [
          'If something goes wrong, first try to resolve it through the booking chat. If that does not work, use “Report a problem” on the booking. Reports can cover property damage, poor workmanship, unauthorised charges, misconduct, safety incidents and warranty disputes, and can include photo evidence.',
          'The UstaadBid team may review the booking, messages, warranty records and evidence, record notes and an outcome, and take action on accounts. UstaadBid is not a court or arbitrator and its outcomes do not replace your legal rights.',
        ],
      },
      {
        heading: 'Suspension and termination',
        body: [
          'We may suspend or close an account, or remove content, if we reasonably believe these Terms have been broken, if someone’s safety is at risk, or if we are required to by law. For serious cases we may act immediately and review afterwards. You may stop using UstaadBid at any time.',
        ],
      },
      {
        heading: 'Availability and changes to the platform',
        body: [
          'We work to keep UstaadBid available but cannot promise it will always be uninterrupted or error free. We may change or remove features. Where the law requires us to give notice or keep a service available, we will do so.',
        ],
      },
      {
        heading: 'UstaadBid’s liability',
        body: [
          'To the extent permitted by applicable law, UstaadBid is not responsible for the acts or omissions of independent technicians or customers, or for the quality of repair work, because UstaadBid is not a party to the repair agreement.',
          'This does not limit any liability that cannot lawfully be limited, including for UstaadBid’s own negligence, fraud, or breach of statutory obligations. [[Lawyer to review whether any further limit on UstaadBid’s liability is appropriate and lawful in Pakistan.]]',
        ],
      },
      {
        heading: 'Privacy',
        body: ['Our {{privacy}} explains what information we collect and how we use it.'],
      },
      {
        heading: 'Changes to these Terms',
        body: [
          'We may update these Terms. Each version has a version number and a “last updated” date at the top of the page. When we publish a new version we will ask existing users to review and accept it. Past versions that you accepted are kept as a record.',
        ],
      },
      {
        heading: 'Governing law and disputes',
        body: [
          'These Terms are governed by the laws of Pakistan. Disputes with UstaadBid are subject to [[jurisdiction and venue, to be confirmed by a qualified Pakistani lawyer]]. This does not affect any consumer protection rights you have under applicable law.',
        ],
      },
      { heading: 'Contact', body: CONTACT },
    ],
  },

  /* ------------------------------------------------------------- CUSTOMER AGREEMENT ------------------------------------------------------------- */
  customer_agreement: {
    title: 'Customer Agreement',
    summary: 'What UstaadBid expects from customers, and what customers can expect in return.',
    sections: [
      {
        heading: 'Purpose',
        body: [
          'This Customer Agreement applies to everyone who uses UstaadBid to find a technician. It works together with the {{terms}}. UstaadBid is a marketplace; the repair agreement is between you and the technician you choose.',
        ],
      },
      {
        heading: 'Accurate personal and location information',
        body: [
          'Give your real name and a working email address, and keep your profile up to date. Complete your address (country, province, city, area, street, house number and a landmark) accurately and keep it up to date. Your full address is shared with a technician only after they accept your booking. If a technician cannot reach your location because the address is wrong, UstaadBid is not responsible for the resulting delay. If you share an exact address in a message, make sure it is correct, and share it only with the technician you have booked.',
        ],
      },
      {
        heading: 'Honest repair descriptions',
        body: [
          'Describe the problem as accurately as you can: what is wrong, when it started, the brand and age of the item, and anything already tried. Photos you upload must show the real problem. Misleading descriptions can lead to wrong quotes and wasted visits.',
        ],
      },
      {
        heading: 'Disclosing existing damage and safety hazards',
        body: [
          'Before work starts, tell the technician about:',
          {
            list: [
              'any existing damage in the area where work will be done (taking dated photos beforehand is a good idea);',
              'known safety hazards such as damaged wiring, gas smells, water near electrical points, unstable ceilings or walls, or exposed hazardous materials;',
              'fragile, valuable or hard-to-replace items that need extra care.',
            ],
          },
          'If you do not disclose known hazards or existing damage, it may be harder to show that the technician is responsible for a problem later.',
        ],
      },
      {
        heading: 'Reasonable access to the repair location',
        body: [
          'Make sure the technician can reach the place where work is needed at the agreed time, that the area is safe and reasonably clear, and that a responsible adult is available. Do not ask a technician to do work you believe is unsafe.',
        ],
      },
      {
        heading: 'Confirming the price before work starts',
        body: [
          'Check the price, estimated time and warranty on the bid or booking before the technician starts. When you accept a bid, you are agreeing to that price.',
          'For a direct booking, the technician’s price appears on your booking when they accept it. If you do not agree with it, cancel the booking before work starts (see the {{cancellation}}) rather than letting work begin.',
        ],
      },
      {
        heading: 'Approving additional work and charges',
        body: [
          'If the technician finds more work is needed, they must ask you first. Only approve extra work or charges if you agree, and agree the amount in the booking chat so there is a record. You do not have to pay for extra work or charges you did not approve.',
        ],
      },
      {
        heading: 'Respectful behaviour',
        body: [
          'Treat technicians with courtesy and respect. Harassment, threats, discrimination, abusive language, unsafe working conditions or attempts to take advantage of a technician are not allowed and can lead to account restrictions.',
        ],
      },
      {
        heading: 'Payment obligations',
        body: [
          'Pay the agreed price (plus any additional work you approved) directly to the technician, in cash, after the repair is completed and you have confirmed it. Do not pay in advance. Confirm in the app that you have paid so both sides have a record. See the {{refund_payment}}.',
        ],
      },
      {
        heading: 'Warranty conditions',
        body: [
          'If the technician agreed a warranty, it is recorded on UstaadBid after the job. To use it, make a claim while the warranty is active and describe the same fault. Misuse, unrelated faults or damage caused by others are normally not covered. See the {{warranty}}.',
        ],
      },
      {
        heading: 'Cancellation rules',
        body: [
          'You can cancel a request or booking before work starts. Cancelling repeatedly at the last minute, or not being available when the technician arrives, may lead to restrictions. See the {{cancellation}}.',
        ],
      },
      {
        heading: 'Property damage',
        body: [
          'If something is damaged during a job, report it through UstaadBid as soon as reasonably possible with photos and a clear description. A technician may be held responsible for damage caused by negligence, misconduct, unauthorised work or failure to exercise reasonable care. UstaadBid is a marketplace facilitator and does not automatically assume financial responsibility for damage caused by independent technicians. The full wording is in the {{terms}}.',
        ],
      },
      {
        heading: 'Complaints and dispute reporting',
        body: [
          'Raise problems in the booking chat first. If they are not resolved, use “Report a problem” on the booking and choose the type of problem: property damage, poor workmanship, unauthorised charges, technician misconduct, a safety incident or a warranty dispute. Be truthful. Knowingly false reports can lead to action on your account.',
        ],
      },
      {
        heading: 'Reviews',
        body: [
          'After a completed job you can review the technician. Reviews must be honest and based on your own experience.',
        ],
      },
      {
        heading: 'Suspension',
        body: [
          'UstaadBid may restrict or close a customer account for serious or repeated breaches of this agreement or the {{terms}}.',
        ],
      },
      { heading: 'Contact', body: CONTACT },
    ],
  },

  /* ----------------------------------------------------------- TECHNICIAN AGREEMENT ----------------------------------------------------------- */
  technician_agreement: {
    title: 'Technician Agreement',
    summary: 'The standards technicians agree to when they use UstaadBid to find work.',
    sections: [
      {
        heading: 'Independent service provider',
        body: [
          'This Technician Agreement applies to everyone who registers as a technician. It works together with the {{terms}}.',
          {
            list: [
              'You are an **independent service provider**. You are not an employee, agent, partner or representative of UstaadBid, and you cannot make commitments on UstaadBid’s behalf.',
              'The repair agreement is between you and the customer. You decide how to carry out the work, using your own tools and materials, in a safe and lawful way.',
              'You are responsible for your own taxes, registrations, permits and any licences your work requires.',
            ],
          },
        ],
      },
      {
        heading: 'Genuine identity and verification information',
        body: [
          'Provide your real name, skills, experience and location. Do not impersonate anyone, give false information, or let someone else use your account. Keep your profile accurate, and provide any documents or details we reasonably ask for during verification.',
          {
            callout:
              'Verification is not a guarantee of future performance and is not insurance coverage. Being approved on UstaadBid does not mean UstaadBid insures your work or protects you or the customer against loss.',
          },
          'UstaadBid may review, suspend or withdraw your verification if information proves false or your conduct changes.',
        ],
      },
      {
        heading: 'Professional behaviour',
        body: [
          'Be punctual, polite and respectful. Tell the customer promptly if you will be late. Do not work under the influence of alcohol or drugs. Respect the customer’s home and household.',
        ],
      },
      {
        heading: 'Technical competence',
        body: [
          'You choose one service category (for example AC repair or plumbing) when you register. You may only see, bid for and accept jobs in your approved category, and you may change it only with admin approval. Only bid for or accept work you are competent and permitted to do. If a job is beyond your skills, or needs a licensed specialist, say so and decline it instead of attempting it. Use suitable methods, tools and parts, and be honest about what a repair involves.',
        ],
      },
      {
        heading: 'Responsibility for repair quality',
        body: [
          'You are responsible for the quality of your workmanship and the parts you supply. If your work is faulty, you must put it right in line with the warranty you agreed and with the {{warranty}}.',
        ],
      },
      {
        heading: 'Property protection',
        body: [
          'Take reasonable care of the customer’s property.',
          {
            list: [
              'Before you start, look at the work area with the customer and note any existing damage (photos are recommended).',
              'Protect floors, furniture and fittings where it is sensible to do so.',
              'If something is damaged, tell the customer straight away and report it through UstaadBid.',
            ],
          },
        ],
      },
      {
        heading: 'Safety requirements',
        body: [
          {
            list: [
              'Follow safe working practices for the type of work, including isolating electricity, gas and water before working on those systems.',
              'Use appropriate protective equipment and tools in good condition.',
              'Do not carry out work you believe is unsafe, and do not leave an installation in an unsafe condition.',
              'Warn the customer about any hazard you find, and report safety incidents through UstaadBid.',
            ],
          },
        ],
      },
      {
        heading: 'No unauthorised additional work',
        body: [
          'Do not carry out additional work, or add charges, without the customer’s clear approval first. Record approvals in the booking chat. Work the customer did not approve may not be payable.',
        ],
      },
      {
        heading: 'No hidden charges',
        body: [
          'Be open about your price, including labour, parts and any transport you intend to charge. Do not change the agreed price except for additional work the customer approved. Do not demand payment in advance.',
        ],
      },
      {
        heading: 'Respect for customer privacy',
        body: [
          'Use a customer’s details only to carry out the job. Do not share their address, phone number, messages or photos of their home, do not photograph people or private areas without permission, and do not contact them afterwards for unrelated reasons.',
        ],
      },
      {
        heading: 'No harassment, theft, fraud or misconduct',
        body: [
          'You must not harass, threaten or discriminate against anyone, steal or damage property on purpose, deceive customers, take payment for work you do not do, or otherwise behave dishonestly or unlawfully.',
        ],
      },
      {
        heading: 'Honouring warranty commitments',
        body: [
          'If you agree a warranty in your bid or booking, you must keep to it. Record a warranty on UstaadBid once the job is completed, state clearly what is and is not covered, respond promptly to valid claims and carry out covered revisits without charging again for the covered fault.',
        ],
      },
      {
        heading: 'Communication',
        body: [
          'Reply to customers in a reasonable time. Keep important agreements, such as price changes, extra work and schedule changes, in the booking chat. Do not abandon a confirmed booking without notice; if you must cancel, do so as early as possible under the {{cancellation}}.',
        ],
      },
      {
        heading: 'Responsibility for negligence and property damage',
        body: [
          'You may be held responsible for damage you cause to a customer’s home, electrical system, plumbing, appliances, furniture or other property through negligence, misconduct, unauthorised work or failure to exercise reasonable care. Responsibility depends on the facts and the applicable law.',
          'UstaadBid is a marketplace facilitator and does not provide insurance or automatically assume financial responsibility for damage caused by independent technicians. You should consider whether you need your own insurance for your work. You agree to cooperate with reasonable requests for information and evidence if a report is made.',
        ],
      },
      {
        heading: 'Account suspension for serious violations',
        body: [
          'UstaadBid may suspend or close a technician account, immediately if necessary, for serious violations. Examples include fraud, theft, harassment, serious safety breaches, false verification information, demanding unagreed payments, or repeated no-shows or serious complaints.',
          'Where appropriate we will tell you the reason and give you a chance to respond. [[Business to confirm the review and appeal process.]] Warranty obligations for completed work continue after suspension.',
        ],
      },
      {
        heading: 'Fees',
        body: [
          '[[Business to confirm: describe any platform fee or commission technicians pay. If there are none at the date of this version, say so here.]]',
        ],
      },
      { heading: 'Contact', body: CONTACT },
    ],
  },

  /* --------------------------------------------------------------- PRIVACY --------------------------------------------------------------- */
  privacy: {
    title: 'Privacy Policy',
    summary: 'What information UstaadBid collects, how it is used and who can see it.',
    sections: [
      {
        heading: 'Who we are',
        body: [
          'UstaadBid is a marketplace connecting customers with independent technicians in Pakistan, operated by ' +
            COMPANY.legalName +
            '. This policy explains how we handle personal information when you use UstaadBid. We have tried to describe only what the platform actually does at the date of this version.',
        ],
      },
      {
        heading: 'Information we collect',
        body: [
          {
            list: [
              '**Name and email address.** Needed to create your account and send sign-in codes and notifications. Your password is stored only as a one-way hash, never in readable form.',
              '**Phone numbers.** UstaadBid does not currently ask for a phone number when you register. If you choose to share one in a message, it is stored as part of that message. [[Update this line if phone numbers are added to profiles or bookings.]]',
              '**Address.** Every user gives a structured address (country, province, city, area, street, house number, landmark and optional postal code). Repair requests show only the city and area. The full address is copied onto a booking and shown to the technician only after they accept it.',
              '**Technician profile information.** Name, address, your approved service category (specialization) and chosen services, profile photo, work photos, verification status, and ratings and reviews you receive.',
              '**Uploaded photographs.** Repair photos, profile and work photos, and evidence you attach to reports.',
              '**Messages and booking records.** Chat messages, requests, bids, bookings (category, description, price, warranty period, dates, status), cash payment confirmations, reviews, and the service terms each side confirmed.',
              '**Warranty and complaint information.** Warranty records, warranty claims, reports of problems, attached evidence, and the notes and outcomes recorded by the UstaadBid team.',
              '**Legal acceptance records.** Which legal documents and versions you accepted, and when.',
              '**Security information.** Sign-in codes (stored in hashed form and deleted automatically shortly after they expire) and a session cookie that keeps you signed in. We do not currently use advertising trackers. [[Update if analytics or advertising tools are added.]]',
            ],
          },
        ],
      },
      {
        heading: 'How we use information',
        body: [
          {
            list: [
              'to run the marketplace: showing requests, bids, bookings, messages, warranties and reviews to the right people;',
              'to review and approve technicians;',
              'to send sign-in codes and notifications;',
              'to keep records of bookings, warranties, agreements accepted and reports;',
              'to review complaints and property damage reports, and to enforce our terms;',
              'to prevent fraud and abuse and keep the platform secure;',
              'to meet legal obligations.',
            ],
          },
        ],
      },
      {
        heading: 'Who can see what',
        body: [
          {
            list: [
              '**Public visitors** can see approved technicians’ profiles (name, city, area, skills, photos, ratings, and reviews showing the reviewer’s first name) and open repair requests (title, description, photos, city and area; never street, house number or landmark). A request does not show the customer’s name or account. Technicians signed in to the platform only see requests in their own approved category.',
              '**The customer and technician on a booking** can see that booking and its chat. Other users cannot.',
              '**Technicians** see a customer’s name on a booking only after a bid is accepted or a booking request is sent to them. They see the street, house number and landmark only after the booking is accepted or confirmed.',
              '**Authorised UstaadBid administrators** can view accounts, bookings, reports and evidence. Booking chats are opened only to investigate a report that has been filed, and each time this happens it is recorded in an audit log.',
              '**Service providers** that help us run UstaadBid process information on our behalf: our cloud database host, our image hosting provider (Cloudinary) and our email delivery provider (used to send sign-in codes). We do not sell personal information and we do not share it for advertising.',
              '**Legal requirements.** We may disclose information where the law requires it or to protect people’s safety.',
            ],
          },
        ],
      },
      {
        heading: 'How long we keep information',
        body: [
          'We keep account, booking, warranty, report and agreement records while your account is active and for as long as they may be needed for warranties, complaints, legal claims or legal compliance. Sign-in code records are deleted automatically about an hour after they expire.',
          '[[Retention periods and deletion process to be set with legal advice. The platform does not currently delete other records on an automatic schedule.]]',
          'Acceptance records are kept as evidence of the agreements you accepted.',
        ],
      },
      {
        heading: 'Security',
        body: [
          'The protections currently in place include:',
          {
            list: [
              'passwords stored only as salted hashes;',
              'a one-time email code required at every sign-in, which expires after 5 minutes, with a temporary block after repeated wrong codes;',
              'sign-in sessions held in an HTTP-only cookie (also marked secure in production);',
              'rate limits on sign-in and registration;',
              'role-based access so customers, technicians and administrators can only reach what their role allows;',
              'limits on the type and size of uploaded images.',
            ],
          },
          'No online service is completely secure. UstaadBid has not been independently certified against any security standard. [[Update only if this changes.]] Please keep your password and sign-in codes private.',
        ],
      },
      {
        heading: 'Your choices and rights',
        body: [
          {
            list: [
              'You can view and update your name, location, photo and (for technicians) skills and work photos in your profile.',
              'You can ask us to give you a copy of your information, to correct it, or to delete it, by contacting us at {{support}}. We may need to keep some records for legal reasons or while a complaint or claim is open.',
              'You can ask a question or raise a concern about how we handle your information and, where the law allows, complain to the relevant authority.',
            ],
          },
          '[[Lawyer to confirm which Pakistani data protection laws apply and add the specific rights and response times they require.]]',
        ],
      },
      {
        heading: 'Children',
        body: [
          'UstaadBid is for people aged 18 and over. We do not knowingly collect information from children.',
        ],
      },
      {
        heading: 'Where information is stored',
        body: [
          'Our service providers may store or process information on servers outside Pakistan. [[Confirm hosting regions.]]',
        ],
      },
      {
        heading: 'Changes to this policy',
        body: [
          'We may update this policy. Each version carries a version number and a “last updated” date, and we will ask existing users to review significant changes.',
        ],
      },
      { heading: 'Contact', body: CONTACT },
    ],
  },

  /* ----------------------------------------------------------- CANCELLATION ----------------------------------------------------------- */
  cancellation: {
    title: 'Cancellation Policy',
    summary: 'How requests and bookings can be cancelled, and what to expect.',
    sections: [
      {
        heading: 'Overview',
        body: [
          'This policy explains how customers and technicians can cancel on UstaadBid. “Before work starts” means before the technician has marked the booking as in progress.',
        ],
      },
      {
        heading: 'Cancelling a repair request',
        body: [
          'A customer can cancel an open repair request at any time before accepting a bid. Technicians will no longer see it and bids on it are dropped. A technician can withdraw a pending bid at any time before it is accepted.',
        ],
      },
      {
        heading: 'Cancelling a booking',
        body: [
          'Either the customer or the technician can cancel a booking using the Cancel button while it is “Awaiting technician” or “Confirmed”. The other person is notified.',
          'Once the technician has started the repair, the booking can no longer be cancelled in the app. Talk to each other in the booking chat, and if there is a problem use “Report a problem”.',
        ],
      },
      {
        heading: 'Price changes and direct bookings',
        body: [
          'For a direct booking, the technician’s price appears on your booking when they accept. A customer who does not agree with it may cancel before work starts.',
        ],
      },
      {
        heading: 'Cancellation charges',
        body: [
          'UstaadBid does not charge a cancellation fee. [[Business to confirm.]]',
          'A technician may only charge for a visit or time already spent if this was clearly agreed in writing in the booking chat before the visit. Any such charge must be reasonable and the customer may dispute it by reporting it.',
        ],
      },
      {
        heading: 'Technician cancellations and no-shows',
        body: [
          'Technicians should cancel as early as possible and tell the customer why. Repeated late cancellations or not turning up may lead to a warning, restrictions or suspension.',
        ],
      },
      {
        heading: 'Customer not available',
        body: [
          'If a technician arrives at the agreed time and cannot get access, they should contact the customer in the chat and may report it. Customers who repeatedly cancel late or are not available may face restrictions.',
        ],
      },
      {
        heading: 'Safety',
        body: [
          'Either side may stop or cancel a job if they believe it is unsafe. Please explain in the chat and report any safety incident.',
        ],
      },
      {
        heading: 'Disagreements about a cancellation',
        body: [
          'If you disagree about a cancellation or a charge connected with it, use “Report a problem” on the booking. See the {{terms}} for how reports are handled.',
        ],
      },
    ],
  },

  /* -------------------------------------------------------------- WARRANTY -------------------------------------------------------------- */
  warranty: {
    title: 'Warranty Policy',
    summary: 'How technician warranties are recorded and how to claim a free revisit.',
    sections: [
      {
        heading: 'How warranties work',
        body: [
          'A warranty is a promise by the technician about their own work. The number of warranty days is agreed in the bid or when the technician accepts a direct booking. After the job is completed the technician records a warranty on UstaadBid stating what is covered and what is not.',
          {
            callout:
              'UstaadBid is not the warrantor. We provide the tools to record warranties and make claims, and we may help when there is a dispute, but the warranty is given by the technician. UstaadBid does not provide its own guarantee or insurance on technicians’ work.',
          },
        ],
      },
      {
        heading: 'Warranty period',
        body: [
          'The warranty starts when the technician records it and lasts for the number of days agreed. If no warranty period was agreed (0 days), no warranty record is issued.',
        ],
      },
      {
        heading: 'What is covered',
        body: [
          'A warranty covers the fault described on the warranty record. If the same fault comes back because of the technician’s workmanship or the parts they supplied, the customer can ask for a free revisit: the technician returns to inspect and correct the covered fault without charging again for that covered work.',
        ],
      },
      {
        heading: 'What is usually not covered',
        body: [
          'Unless the warranty record says otherwise, the following are normally excluded:',
          {
            list: [
              'faults unrelated to the repaired problem;',
              'damage from misuse, accidents, power surges or water damage;',
              'damage caused after someone else has repaired or tampered with the item;',
              'normal wear and consumable parts;',
              'anything listed as an exclusion on the warranty record.',
            ],
          },
        ],
      },
      {
        heading: 'Making a claim',
        body: [
          {
            list: [
              'Open Warranties in your account and choose “Claim a free revisit” while the warranty is active.',
              'Describe the fault that has returned. Only one claim can be active per warranty at a time.',
              'The technician is notified. A claim moves through Submitted, Under review, Revisit scheduled, and then Resolved or Rejected.',
            ],
          },
        ],
      },
      {
        heading: 'Technician’s duties',
        body: [
          'Technicians must respond promptly to claims, attend covered revisits, and give honest reasons if they reject a claim. Exclusions must be reasonable and stated on the warranty record.',
        ],
      },
      {
        heading: 'Escalation',
        body: [
          'If a claim is not handled fairly, the customer can escalate it. The UstaadBid team may review the warranty record, booking, messages and evidence and record an outcome. We cannot promise a particular result, and we are not a court.',
        ],
      },
      {
        heading: 'Your legal rights',
        body: [
          'This policy does not affect any rights you have under applicable law, including consumer protection law.',
        ],
      },
    ],
  },

  /* ----------------------------------------------------------- REFUND & PAYMENT ----------------------------------------------------------- */
  refund_payment: {
    title: 'Refund and Payment Policy',
    summary: 'How payment works on UstaadBid and what to do if you are charged incorrectly.',
    sections: [
      {
        heading: 'How payment works',
        body: [
          'UstaadBid works on a cash-on-service basis. The customer pays the technician directly, in cash, after the work is completed and confirmed. Nothing is paid in advance through the platform.',
          'UstaadBid does not currently collect, hold or process payments for repairs. [[Update this policy if online payments are introduced.]]',
        ],
      },
      {
        heading: 'Agreed price and additional work',
        body: [
          'The price is the one in the accepted bid or on the accepted booking. Additional work or charges must be approved by the customer before the work is done, and approvals should be recorded in the booking chat. Customers are not required to pay for additional charges they did not approve.',
        ],
      },
      {
        heading: 'Cash payment record',
        body: [
          'After the job the technician marks that cash was received and the customer confirms it. This is only a record that helps avoid disagreements. UstaadBid is not part of the cash payment itself.',
        ],
      },
      {
        heading: 'Platform fees',
        body: [
          '[[Business to confirm: state any fees charged to customers or technicians. If there are none at the date of this version, say so.]]',
        ],
      },
      {
        heading: 'Refunds',
        body: [
          'Because UstaadBid does not receive customers’ payments, UstaadBid does not issue refunds itself and cannot guarantee that a refund will be given. A refund or price adjustment is something the customer and technician agree between themselves.',
          'A customer may reasonably ask for a refund or adjustment where, for example, the work was not done, the repair is defective, or they were charged more than agreed. The steps are:',
          {
            list: [
              'Raise it with the technician in the booking chat and explain what you want.',
              'If it is not resolved, use “Report a problem” on the booking and give details and evidence.',
              'The UstaadBid team may review the evidence, record an outcome, ask the technician to correct the issue, and take action on the technician’s account. This outcome is not a court judgment.',
            ],
          },
          'Customers can also use any remedies available to them under the law.',
        ],
      },
      {
        heading: 'Overcharging and suspicious requests',
        body: [
          'If a technician asks for more than the agreed price, or for payment in advance, do not pay and report it. UstaadBid does not currently ask customers to send money for repairs.',
        ],
      },
      {
        heading: 'Parts, receipts and taxes',
        body: [
          'Technicians should explain what parts they supply and the cost, and give a receipt if asked. Technicians are responsible for their own taxes.',
        ],
      },
    ],
  },
};

export const LEGAL_ORDER = [
  'terms',
  'customer_agreement',
  'technician_agreement',
  'privacy',
  'cancellation',
  'warranty',
  'refund_payment',
];
