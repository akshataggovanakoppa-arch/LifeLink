import { Router } from "express";
import { asyncHandler } from "../middleware/error";
import { config } from "../config";
import { CAN_RECEIVE_FROM, MEDICAL_DISCLAIMER } from "../../shared/blood";

const router = Router();

function deterministicFallbackReply(question: string): { reply: string; suggestedLinks: { label: string; to: string }[] } {
  const q = question.toLowerCase();

  if (q.includes("diagnos") || q.includes("sick") || q.includes("medicine") || q.includes("clear") || q.includes("symptom")) {
    return {
      reply:
        "I cannot diagnose illnesses, interpret lab tests, or provide medical clearance. For any health concern or final donor/patient medical screening, please consult a qualified doctor or blood-bank medical officer.",
      suggestedLinks: [{ label: "Preliminary Eligibility Check", to: "/eligibility" }],
    };
  }

  if (q.includes("emergency") || q.includes("request") || q.includes("urgent") || q.includes("sos")) {
    return {
      reply:
        "To raise an urgent blood request on LifeLink:\n1. Open **Request Blood** (`/request`) and enter the patient reference, blood group, component, hospital address, and required time.\n2. Contact the hospital's own blood bank directly while LifeLink verifies and alerts your **Smart Emergency Donor Circle**.\n3. Track live progress on the **Emergency Request Tracker** (`/tracker`) and inspect backup sources if needed.",
      suggestedLinks: [
        { label: "Request Blood", to: "/request" },
        { label: "Rescue Tracker", to: "/tracker" },
        { label: "Live Availability Map", to: "/map" },
      ],
    };
  }

  if (q.includes("register") || q.includes("donor") || q.includes("age") || q.includes("18")) {
    return {
      reply:
        "To register as a voluntary donor on LifeLink:\n• You must be **18 years or older**.\n• Complete **Become a Donor** (`/donate`) with your blood group, district/city, availability, and consent for emergency alerts.\n• After registration, view your **Digital Donor Identity Card** (`/donor-card`) and earn **HemoHeroes** recognition for verified donations.\n• Note: Blood-bank medical staff always conduct the final screening on donation day.",
      suggestedLinks: [
        { label: "Become a Donor", to: "/donate" },
        { label: "Digital Donor Card", to: "/donor-card" },
        { label: "Eligibility Questionnaire", to: "/eligibility" },
      ],
    };
  }

  if (q.includes("blood group") || q.includes("compatible") || q.includes("o-") || q.includes("ab+")) {
    const summary = Object.entries(CAN_RECEIVE_FROM)
      .map(([group, donors]) => `• **${group}** can generally receive red cells from: ${donors.join(", ")}`)
      .join("\n");
    return {
      reply:
        `Here is an educational overview of ABO/Rh red-cell compatibility:\n${summary}\n\n*Important:* Qualified blood-bank staff always perform official blood typing, crossmatching, and component compatibility checks before any transfusion.`,
      suggestedLinks: [
        { label: "Find Donors", to: "/donors" },
        { label: "Blood Availability", to: "/availability" },
      ],
    };
  }

  if (q.includes("procedure") || q.includes("process") || q.includes("how") || q.includes("long")) {
    return {
      reply:
        "A typical voluntary whole-blood donation takes about 30–45 minutes total:\n1. Registration & brief health history review with blood-bank staff.\n2. Mini check-up (pulse, blood pressure, temperature, haemoglobin).\n3. Donation itself (~8–10 minutes using sterile, single-use equipment).\n4. 10–15 minutes of rest and refreshments before leaving.\nStandard whole-blood intervals are typically at least 90 days—always follow your blood bank's guidance.",
      suggestedLinks: [
        { label: "Eligibility Questionnaire", to: "/eligibility" },
        { label: "Donation Camps", to: "/camps" },
      ],
    };
  }

  return {
    reply:
      "Welcome to the **LifeLink — Blood Connect AI Assistant**! I can help you with:\n• How blood donation works and general procedures\n• How to register as an 18+ donor or create an emergency blood request\n• Educational blood-group compatibility information\n• Navigating LifeLink pages (Live Map, Donor Circle, Rescue Tracker, Digital Donor Card, Camps)\n\nAsk me anything about using LifeLink!",
    suggestedLinks: [
      { label: "Main Dashboard", to: "/dashboard" },
      { label: "Find Donors", to: "/donors" },
      { label: "Request Blood", to: "/request" },
    ],
  };
}

router.post(
  "/chat",
  asyncHandler(async (req, res) => {
    const message = String(req.body.message || "").trim();
    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }

    if (config.aiApiKey) {
      try {
        const resp = await fetch(config.aiApiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${config.aiApiKey}`,
          },
          body: JSON.stringify({
            model: config.aiModel,
            messages: [
              {
                role: "system",
                content:
                  "You are the LifeLink — Blood Connect educational assistant. Explain blood donation procedures, registration, emergency request workflows, and general blood group compatibility. NEVER diagnose illnesses, give medical clearance, or replace healthcare professionals.",
              },
              { role: "user", content: message },
            ],
            temperature: 0.3,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { choices?: { message?: { content?: string } }[] };
          const text = data.choices?.[0]?.message?.content;
          if (text) {
            return res.json({
              reply: text,
              mode: "ai_api",
              disclaimer: MEDICAL_DISCLAIMER,
              suggestedLinks: [],
            });
          }
        }
      } catch {
        /* fallback gracefully below */
      }
    }

    const fallback = deterministicFallbackReply(message);
    res.json({
      ...fallback,
      mode: "local_assistant",
      disclaimer: MEDICAL_DISCLAIMER,
    });
  })
);

export default router;
