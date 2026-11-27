## Summary of Prototype Features

| Phase | Detailed activity | Website features | Onsite or non-smartphone alternative | How it helps | Reference or recommended tool |
| :---- | :---- | :---- | :---- | :---- | :---- |
| **1\. Before the visit** | Confirm the appointment and prepare for arrival. | Bilingual reminder with date, time, branch, department, and entrance. Checklist for ID or ARC, NHI card, referral if required, and hospital-provided preparation instructions. | Printed appointment slip and checklist, or phone reminder. | Helps patients arrive at the right location with the required documents. | [Cathay appointment and first-visit instructions](https://reg.cgh.org.tw/en/reg/main.jsp) |
| **2\. Check-in and registration** | Enter first-visit details and complete staff verification. | QR code or link opens an English / 繁體中文 form with examples, dropdowns, review, and help. Status shows Form submitted → Under review → Checked in, with instructions for corrections. | Hospital tablet or touchscreen, bilingual paper form, or staff-assisted check-in. | Reduces guesswork and clarifies whether the patient needs to take another step at the counter. | [Hsinchu Branch bilingual first-visit form](https://webreg.vhct.gov.tw/register/reg_register_hsinchu.pdf) |
| **3\. Waiting and queue tracking** | Get a ticket, find the waiting area, and know when to move. | Show the ticket, current number, and waiting area. Show how many people are ahead and estimated wait when reliable. Notify the patient when their turn approaches or is called. | Same-number printed ticket, synchronized waiting-room TV, and audible calls. TV shows the ticket and destination. | Lets patients track their turn with or without a phone. | [NTUH public queue displays](https://www.ntuh.gov.tw/Fpage.action?fid=2978&muid=3230) [Firebase Realtime Database for demo synchronization](https://firebase.google.com/docs/database/web/read-and-write) |
| **4\. During the visit Finding the next destination** | Find the consultation room, test area, cashier, or pharmacy. | Live visit tracker and next-action card show the stage, destination, and what to bring. Directions show a highlighted route, bilingual signage labels, landmarks, and a step-free option. | Matching physical signs, printed directions, or help from the information desk. | Helps first-time visitors identify the next action and recognize the destination. | [Mappedin demo maps](https://developer.mappedin.com/docs/demo-keys-and-maps) [Hospital universal-design article](https://opinion.cw.com.tw/blog/profile/428/article/16239) |
| **5\. During the visit Communicating and requesting help** | Explain where discomfort is felt or ask about procedures such as getting a medical certificate. | Optional body diagram with a text alternative, bilingual Show staff card, and checklist for certificate signatures and stamps. Optional assistant for approved procedure and direction questions. | Printed communication cards, writing board, interpreter or staff assistance, and counter instructions. | Gives patients another way to express a need and prepare for their next stop. | [Hospital universal-design article](https://opinion.cw.com.tw/blog/profile/428/article/16239) |
| **6\. Payment and pharmacy** | Check the bill, pay, and collect medication if required. | Show the bill breakdown, amount due once issued, when and where to pay, and accepted methods. Include kiosk guidance, an alternative counter when available, and pharmacy alerts. | Printed bill, staff-assisted payment, pharmacy queue display, and audio announcements. | Clarifies which steps remain and where to get help with payment or pickup. |   |
| **7\. After the visit** | Confirm the visit is complete and review follow-up actions. | Visit complete confirmation, printable summary, clinician-provided medication and follow-up instructions, and optional feedback. | Printed visit summary and verbal explanation from staff. | Helps patients know whether any onsite task remains and what to do afterward. |   |

### Phakhom

hello, here are some features I think we can include

1\. Before the visit  
\- Appointment reminders  
\- Visit preparation checklist (what to bring or prepare)

2\. Check-in and registration  
\- QR code registration  
\- Digital queue ticket

3\. During the hospital visit  
\- Hospital map showing the destination, building, and floor  
\- Visit progress tracker showing completed and upcoming procedures  
\- Real-time queue tracking (current number, how many people are ahead, and estimated waiting time)  
\- Queue notifications when their turn is approaching  
\- Language translation (English / Traditional Chinese)  
\- AI assistant for questions about hospital procedures and directions  
\- Medical certificate requests and instructions on where to go for signatures and official stamps

4\. Payment and pharmacy  
\- Payment kiosk guidance  
\- Pharmacy pickup notifications

5\. After the visit  
\- Visit summary and follow-up instructions  
\- Medication instructions (how and when to take the medication)  
\- Feedback system

6\. Accessibility  
\- The system should also be available through hospital TV displays and hospital-provided tablets or touchscreens for patients who don't have smartphones, especially elderly patients who come alone.  
\- Audio queue announcements and larger text for easier access.

Bonus:   
\- International Payment Support: Provide guidance for international patients who cannot use the hospital's current payment options (cash or Taiwan-issued bank cards), and direct them to alternative payment counters or supported payment methods.

### Shella

Check-in and registration

* **QR code registration.** Scan a QR code at the entrance or open a link from the reminder. Start with English / 繁體中文, then show a guided form with examples, dropdowns, and a review step. Offer Help me check in and an assisted counter option.  
* **Live visit tracker**. Update the stage from Form Registration → Form Submitted → Hospital Verification Process (Patient just needs to wait in case some correction is needed) → Checked in → Waiting → Consultation → Test, payment, or pharmacy if required → Visit complete. If the next stage changes, update the next action on the same screen.  
* **Check-in confirmation**. Distinguish Form submitted from Check-in complete. If staff still need to verify documents, tell the patient where to go and what to show.  
* **Digital or printed queue ticket.** Issue the same queue number in either format. Show the patient’s number, their assigned waiting area, and the number currently being served. Show an estimated wait only when the hospital can supply a reliable estimate.

During the hospital visit

* **Next-action card**. Every time a patient needs to move, show the destination, what to prepare, and a Show directions button. For example:  
  Current stage: Waiting for consultation  
  Next action: When A028 is called, go to Room 205 / 205 診間  
  Where: Building A, Floor 2, beside Elevator B  
  Have ready: Queue ticket and NHI card  
  \[Show directions\] · \[Step-free route\]  
* **Indoor directions.** Pair a highlighted floor-plan route with short landmark-based instructions. Use the same room numbers and Chinese labels as the physical signs. Include elevator directions, and let patients start from a known point such as the lobby or check-in counter.  
  Using Mappedin : [https\://developer.mappedin.com/docs/demo-keys-and-maps](https://developer.mappedin.com/docs/demo-keys-and-maps)   
* **Optional symptom communication aid.** Let patients point to a body area or use a text alternative. Show the response privately as patient-reported information the clinician can confirm. This addresses the part of your storyline where your friend helped you explain what you meant.

Payment and departure

* **Payment instructions.** Once billing is ready, show the amount due, the details of what the payment covers, when and where to pay, and which payment methods the hospital accepts. If there’s a pharmacy stop, show it as the next action with separate directions.  
* **Visit complete.** Explicitly tell the patient when there are no more stops, or show any remaining action such as collecting medication or booking a follow-up. Provide a printable summary where appropriate.

Other adds:

- Connect to public display   
- A patient without a smartphone can follow the same call using a printed ticket, large bilingual text on the TV, an audible announcement, and physical signs or printed directions.

