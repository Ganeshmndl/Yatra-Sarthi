import {
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileClock,
  Info,
  LockKeyhole,
  Map,
  MapPin,
  Radio,
  Search,
  ShieldCheck,
  UserCheck,
  UserRoundCheck,
  Users,
  UsersRound,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import SectionHeading from "@/components/SectionHeading";
import FeatureCard from "@/components/FeatureCard";
import EventCard from "@/components/EventCard";
import ProductPreview from "@/components/ProductPreview";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

const events = [
  {
    name: "Chhath Festival (Demo)",
    location: "Ganga Sagar, Janakpur",
    date: "Nov 05 - 08, 2026",
    crowd: "50K+",
    volunteers: "48",
    reports: "12",
    imagePosition: "0% center",
  },
  {
    name: "Janakpur Mela (Demo)",
    location: "Janaki Mandir, Janakpur",
    date: "Nov 24, 2026",
    crowd: "35K+",
    volunteers: "32",
    reports: "8",
    imagePosition: "33.33% center",
  },
  {
    name: "Trade Fair (Demo)",
    location: "Exhibition Ground",
    date: "Dec 12 - 18, 2026",
    crowd: "20K+",
    volunteers: "26",
    reports: "5",
    imagePosition: "66.66% center",
  },
  {
    name: "Cultural Festival (Demo)",
    location: "Rangabhoomi Maidan",
    date: "Jan 15 - 17, 2027",
    crowd: "15K+",
    volunteers: "19",
    reports: "3",
    imagePosition: "100% center",
  },
];

const features = [
  {
    icon: Search,
    title: "Missing Person Reporting",
    description:
      "Create event-linked reports with identity details, photos, and last-seen information.",
    tone: "blue",
  },
  {
    icon: UserRoundCheck,
    title: "Found Person Reporting",
    description:
      "Connect a found individual with the correct event committee and matching reports.",
    tone: "emerald",
  },
  {
    icon: BellRing,
    title: "SOS Emergency Alerts",
    description:
      "Share urgent requests and location context with authorized on-ground responders.",
    tone: "rose",
  },
  {
    icon: ShieldCheck,
    title: "Committee Verification",
    description:
      "Protect report quality through review and approval by trusted event teams.",
    tone: "violet",
  },
  {
    icon: UsersRound,
    title: "Volunteer Coordination",
    description:
      "Assign tasks, receive field updates, and keep response teams working together.",
    tone: "amber",
  },
  {
    icon: Map,
    title: "Event-Based Tracking",
    description:
      "Keep cases, alerts, zones, and safety resources organized around each event.",
    tone: "cyan",
  },
];

const showcases = [
  {
    eyebrow: "Case management",
    title: "Every report, assignment, and update in one place",
    description:
      "Give committees a clear operating picture without losing critical details in calls and message groups.",
    bullets: [
      "Missing and found reports",
      "Status and priority tracking",
      "Assigned volunteer ownership",
    ],
    type: "cases",
  },
  {
    eyebrow: "Live event map",
    title: "Understand what is happening across the venue",
    description:
      "Map safety points, active alerts, event zones, and available teams so coordinators can respond with context.",
    bullets: [
      "Live event zones",
      "Safety point visibility",
      "Volunteer and alert locations",
    ],
    type: "map",
  },
  {
    eyebrow: "Emergency response",
    title: "Turn SOS requests into coordinated action",
    description:
      "Centralize incoming incidents, assign committee ownership, and keep a reliable response timeline.",
    bullets: [
      "Prioritized incident queue",
      "Committee coordination",
      "Response status history",
    ],
    type: "emergency",
  },
  {
    eyebrow: "Mobile experience",
    title: "Critical actions stay simple on the move",
    description:
      "Attendees and volunteers can report, request help, and receive case updates from any modern phone.",
    bullets: [
      "Fast guided reporting",
      "One-tap SOS requests",
      "Real-time notifications",
    ],
    type: "mobile",
  },
];

function TrustStrip() {
  const capabilities = [
    { icon: Search, label: "Missing/Found Reports", description: "Create and manage missing & found person reports with photos, last-seen details, and identity info" },
    { icon: UserRoundCheck, label: "Face-Assisted Matching", description: "AI-assisted facial matching to help committees identify individuals faster" },
    { icon: BellRing, label: "SOS Emergency Alerts", description: "One-tap SOS with location context sent to authorized on-ground responders" },
    { icon: MapPin, label: "Safety-Point Map", description: "Live map of safety zones, check-in points, and volunteer positions per event" },
    { icon: ShieldCheck, label: "Committee Verification", description: "Verified event committees review and approve reports before operational action" },
    { icon: LockKeyhole, label: "Private-Event QR Check-In", description: "Secure QR-based check-in for private events with role-based access control" },
    { icon: Radio, label: "Real-Time Notifications", description: "Push and in-app notifications for case updates, assignments, and alerts" },
    { icon: UsersRound, label: "Role-Based Access", description: "Users see only tools and cases appropriate to their role: user, committee, admin, check-in staff" },
  ];

  return (
    <section className="border-y border-slate-200 bg-slate-50/70">
      <div className="app-container py-10">
        <p className="text-center text-xs font-bold uppercase tracking-[.18em] text-slate-400">
          Platform capabilities
        </p>
        <div className="mt-7 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {capabilities.map((capability) => {
            const Icon = capability.icon;
            return (
              <div
                key={capability.label}
                className="flex flex-col gap-1.5 text-sm text-slate-600"
              >
                <div className="flex items-center justify-center gap-2 text-slate-700">
                  <Icon className="size-4 text-brand-600" />
                </div>
                <strong className="text-center font-semibold">{capability.label}</strong>
                <p className="text-center text-xs text-slate-500">{capability.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-slate-950">
      <Navbar />
      <main>
        <HeroSection />
        <TrustStrip />

        <section className="py-20">
          <div className="app-container grid grid-cols-2 gap-x-8 gap-y-10 xl:grid-cols-4">
            {[
              ["Missing/Found Reports", "Unified case management with photos, details, and status tracking"],
              ["Face-Assisted Matching", "AI-assisted facial recognition to speed up identification"],
              ["SOS Emergency Alerts", "One-tap SOS with live location shared to authorized responders"],
              ["Safety-Point Map", "Interactive map of safety zones, check-in points, and team positions"],
            ].map(([title, description]) => (
              <div key={title} className="border-l-2 border-brand-600 pl-5">
                <strong className="block text-lg font-bold text-slate-950">
                  {title}
                </strong>
                <span className="mt-2 block text-sm text-slate-500">
                  {description}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section
          id="about"
          className="scroll-mt-20 bg-slate-950 py-24 text-white"
        >
          <div className="app-container">
            <SectionHeading
              theme="dark"
              eyebrow="How Yatra Saarthi works"
              title="From first report to safe reunification"
              description="One shared workflow keeps families informed and response teams aligned."
            />
            <div className="relative mt-16 grid gap-10 md:grid-cols-5 md:gap-4">
              <div className="absolute left-[8%] right-[8%] top-5 hidden h-px bg-gradient-to-r from-brand-600 via-blue-300 to-emerald-500 md:block" />
              {[
                [MapPin, "Select Event", "Connect with the right event team."],
                [
                  ClipboardCheck,
                  "Submit Report",
                  "Share clear, useful case details.",
                ],
                [
                  ShieldCheck,
                  "Committee Verification",
                  "Confirm and prioritize the report.",
                ],
                [
                  UsersRound,
                  "Volunteer Coordination",
                  "Assign on-ground responders.",
                ],
                [
                  CheckCircle2,
                  "Safe Reunification",
                  "Close the case with verification.",
                ],
              ].map(([Icon, title, text], index) => (
                <div key={title} className="relative">
                  <span className="relative z-10 grid size-10 place-items-center rounded-full border-4 border-slate-950 bg-brand-600 text-xs font-bold">
                    {index + 1}
                  </span>
                  <Icon className="mt-7 size-5 text-blue-300" />
                  <h3 className="mt-4 text-sm font-bold">{title}</h3>
                  <p className="mt-2 text-xs leading-5 text-slate-400">
                    {text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="events"
          className="scroll-mt-20 py-24"
        >
          <div className="app-container">
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
              <SectionHeading
                align="left"
                eyebrow="Active events"
                title="Choose the event where help is needed"
                description="Each event has its own verified committee, volunteer network, and live report channel."
              />
              <Button variant="outline" asChild className="mb-12 shrink-0">
                <Link to="/select-event">
                  View all events
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {events.map((event) => (
                <EventCard key={event.name} {...event} />
              ))}
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-slate-50 py-24">
          <div className="app-container">
            <SectionHeading
              eyebrow="The platform"
              title="Built for the reality of event operations"
              description="A single operational layer for cases, maps, emergencies, and field communication."
            />
            <div className="mt-20 space-y-24">
              {showcases.map((item, index) => (
                <div
                  key={item.title}
                  className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20"
                >
                  <div className={index % 2 ? "lg:order-2" : ""}>
                    <p className="text-xs font-bold uppercase tracking-[.18em] text-brand-600">
                      {item.eyebrow}
                    </p>
                    <h3 className="mt-4 text-3xl font-bold tracking-[-.035em] text-slate-950">
                      {item.title}
                    </h3>
                    <p className="mt-5 leading-7 text-slate-600">
                      {item.description}
                    </p>
                    <ul className="mt-7 space-y-3">
                      {item.bullets.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-center gap-3 text-sm font-medium text-slate-700"
                        >
                          <span className="grid size-5 place-items-center rounded-full bg-blue-100">
                            <Check className="size-3 text-brand-700" />
                          </span>
                          {bullet}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className={index % 2 ? "lg:order-1" : ""}>
                    <ProductPreview type={item.type} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="features"
          className="scroll-mt-20 py-24"
        >
          <div className="app-container">
            <SectionHeading
              eyebrow="Core capabilities"
              title="The essentials, without operational clutter"
              description="Purpose-built tools for reporting, verification, response, and coordination."
            />
            <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
              {features.map((feature) => (
                <FeatureCard key={feature.title} {...feature} />
              ))}
            </div>
          </div>
        </section>

        <section className="pb-24">
          <div className="app-container mx-auto grid overflow-hidden rounded-2xl bg-brand-600 lg:grid-cols-[1fr_.85fr]">
            <div className="p-8 text-white sm:p-12 lg:p-16">
              <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-200">
                Volunteer network
              </p>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                Powered by community volunteers
              </h2>
              <p className="mt-5 max-w-xl leading-7 text-blue-100">
                Give trusted volunteers clear assignments and a reliable channel
                back to event committees.
              </p>
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {[
                  "Receive nearby alerts",
                  "Help locate individuals",
                  "Coordinate with committees",
                  "Share verified updates",
                ].map((item) => (
                  <p
                    key={item}
                    className="flex items-center gap-3 text-sm font-semibold"
                  >
                    <span className="grid size-6 place-items-center rounded-full bg-white/15">
                      <Check className="size-3.5" />
                    </span>
                    {item}
                  </p>
                ))}
              </div>
              <Button variant="white" asChild className="mt-9">
                <Link to="/register">
                  Join as a volunteer
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
            <div className="relative min-h-80 bg-slate-950 p-8 sm:p-12">
              <div className="absolute inset-0 opacity-20 hero-grid" />
              <div className="relative space-y-3">
                <div className="ml-auto max-w-xs rounded-2xl bg-white p-4 shadow-xl">
                  <p className="text-xs font-bold text-slate-900">
                    New verified assignment
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Check Safety Point B for case CC-142.
                  </p>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-brand-600">
                      350m away
                    </span>
                    <span className="rounded-lg bg-brand-600 px-3 py-1.5 text-[10px] font-bold text-white">
                      Accept
                    </span>
                  </div>
                </div>
                <div className="max-w-xs rounded-2xl border border-white/10 bg-white/10 p-4 text-white backdrop-blur">
                  <p className="text-xs font-bold">Field update received</p>
                  <p className="mt-1 text-[11px] text-slate-300">
                    Volunteer Nisha has arrived at Zone B.
                  </p>
                </div>
                <div className="ml-auto max-w-xs rounded-2xl bg-emerald-500 p-4 text-white">
                  <p className="flex items-center gap-2 text-xs font-bold">
                    <CheckCircle2 className="size-4" />
                    Person located safely
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-50">
                    Committee verification in progress.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-slate-50 px-4 py-24 sm:px-6 lg:px-8">
          <div className="app-container">
            <SectionHeading
              eyebrow="How it works in practice"
              title="Operational capabilities for event safety"
              description="Each capability is designed for real event operations — from reporting to reunification."
            />
            <div className="grid gap-5 lg:grid-cols-3">
              {[
                [
                  UsersRound,
                  "Missing & Found Reporting",
                  "Create detailed reports with photos, identity details, and last-seen information. Found persons can be linked to existing missing reports for faster matching.",
                ],
                [
                  ShieldCheck,
                  "Committee Verification Workflow",
                  "Event committees review and approve reports before they enter the operational queue. This prevents false reports and ensures responders act on verified information.",
                ],
                [
                  MapPin,
                  "Safety-Point Map & Zones",
                  "Interactive map showing safety zones, check-in points, volunteer positions, and active alerts. Coordinators get a live operational picture of the venue.",
                ],
                [
                  BellRing,
                  "SOS Emergency Alerts",
                  "One-tap SOS with location context sent directly to authorized on-ground responders. Priority queue with committee coordination and response status tracking.",
                ],
                [
                  LockKeyhole,
                  "Private-Event QR Check-In",
                  "Secure QR code-based check-in for private events. Role-based access ensures only authorized attendees, volunteers, and staff enter designated zones.",
                ],
                [
                  Radio,
                  "Real-Time Notifications",
                  "Push and in-app notifications for case updates, volunteer assignments, SOS alerts, and committee messages. Keeps all stakeholders informed without message overload.",
                ],
              ].map(([Icon, title, description]) => (
                <div
                  key={title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <Icon className="size-5 text-brand-600" />
                  <h3 className="mt-4 text-sm font-bold text-slate-900">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 py-24 sm:px-6 lg:px-8">
          <div className="app-container mx-auto grid gap-14 lg:grid-cols-[.75fr_1.25fr] lg:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-brand-600">
                Security and trust
              </p>
              <h2 className="mt-4 text-3xl font-bold tracking-[-.035em] sm:text-4xl">
                Sensitive cases deserve serious safeguards
              </h2>
              <p className="mt-5 leading-7 text-slate-600">
                Yatra Saarthi is designed around verified access, accountable
                actions, and event-specific information boundaries.
              </p>
            </div>
            <div className="grid gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-2">
              {[
                [
                  LockKeyhole,
                  "Role-Based Access",
                  "Users see only the tools and cases appropriate to their role.",
                ],
                [
                  ShieldCheck,
                  "Committee Verification",
                  "Authorized teams review reports before operational action.",
                ],
                [
                  FileClock,
                  "Audit Logs",
                  "Important case actions remain traceable and accountable.",
                ],
                [
                  Eye,
                  "Privacy Controls",
                  "Sensitive personal information is handled with intentional visibility.",
                ],
                [
                  UserCheck,
                  "Event Permissions",
                  "Access stays scoped to assigned events and responsibilities.",
                ],
                [
                  CheckCircle2,
                  "Secure Handling",
                  "Consistent workflows reduce unnecessary sharing and confusion.",
                ],
              ].map(([Icon, title, text]) => (
                <div key={title} className="bg-white p-6">
                  <Icon className="size-5 text-brand-600" />
                  <h3 className="mt-4 text-sm font-bold">{title}</h3>
                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    {text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-24">
          <div className="app-container mx-auto rounded-2xl bg-slate-950 px-6 py-16 text-center text-white sm:px-12">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Ready to improve event safety?
            </h2>
            <p className="mx-auto mt-4 max-w-2xl leading-7 text-slate-400">
              Join organizers, volunteers, and community leaders using Yatra
              Saarthi to coordinate safer public events.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link to="/login">
                  Register Your Event
                </Link>
              </Button>
              <Button
                variant="outline"
                size="lg"
                asChild
                className="border-slate-700 bg-transparent text-white hover:border-slate-500 hover:bg-slate-900 hover:text-white"
              >
                <Link to="/register">
                  Get Started
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export default LandingPage;
