// Collected 26 Dec 2026. Registration is unconfirmed. Dates from the listings below.
// Hackathons: github.com/Levixon10/hackathon-radar @ 32d21b7
// Internships: github.com/Paulie-Aditya/india-internships-and-fresher-jobs @ 67c3ddc
// Events and conferences: github.com/tech-conferences/conference-data @ 1e781d5
// reviewBy hides undated internship leads after two weeks. Never display it as a deadline.
export type Listing = {
  category: string
  title: string
  provider: string
  location: string
  url: string
  deadline?: string
  start?: string
  reviewBy?: string
  selfPaced?: boolean
}

export const listings: Listing[] = [
  {
    "category": "Hackathons",
    "title": "Winter Data Science Hackathon",
    "provider": "Gradient Learnings",
    "location": "Online",
    "url": "https://unstop.com/hackathons/winter-data-science-hackathon-gradient-learnings-1839499",
    "deadline": "2027-01-03T12:00:00+05:30"
  },
  {
    "category": "Hackathons",
    "title": "SOZO",
    "provider": "Honda Digital Innovation India Private Ltd",
    "location": "Online",
    "url": "https://unstop.com/hackathons/crp-sozo-honda-digital-innovation-india-private-ltd-1883353",
    "deadline": "2027-01-03T23:59:00+05:30"
  },
  {
    "category": "Hackathons",
    "title": "Kalpa 2026: Deep Tech Hackathon",
    "provider": "Kairos Creative",
    "location": "Online",
    "url": "https://unstop.com/hackathons/kalpa-2026-deep-tech-hackathon-kairos-creative-1829531",
    "deadline": "2027-01-07T23:59:00+05:30"
  },
  {
    "category": "Hackathons",
    "title": "SharkHack 2027",
    "provider": "Impulse",
    "location": "Delhi",
    "url": "https://unstop.com/hackathons/sharkhack-2027-impulse-1760483",
    "deadline": "2027-01-10T23:59:00+05:30"
  },
  {
    "category": "Hackathons",
    "title": "CodeStorm X – AI Cybersecurity Open Innovation Hackathon",
    "provider": "RANKUP",
    "location": "Online",
    "url": "https://unstop.com/hackathons/codestorm-x-ai-cybersecurity-open-innovation-hackathon-rankup-1889876",
    "deadline": "2027-01-13T23:59:00+05:30"
  },
  {
    "category": "Hackathons",
    "title": "Hacksmart 2.0 Hackathon",
    "provider": "Geek Room",
    "location": "Gurgaon",
    "url": "https://unstop.com/hackathons/hacksmart-20-geek-room-1799091",
    "deadline": "2027-01-15T23:59:00+05:30"
  },
  {
    "category": "Hackathons",
    "title": "Bengaluru Hacks 2027",
    "provider": "DotRepo Corp.",
    "location": "Online",
    "url": "https://unstop.com/hackathons/bengaluru-hacks-2027-dotrepo-corp-1891199",
    "deadline": "2027-01-17T23:59:00+05:30"
  },
  {
    "category": "Hackathons",
    "title": "Hack Devengers 3.0",
    "provider": "Devengers",
    "location": "Online",
    "url": "https://unstop.com/hackathons/hack-devengers-30-devengers-1857389",
    "deadline": "2027-01-23T23:59:00+05:30"
  },
  {
    "category": "Hackathons",
    "title": "XYRON FLAGFALL 2027",
    "provider": "Xyron.one",
    "location": "Online",
    "url": "https://unstop.com/hackathons/xyron-flagfall-2027-xyronone-1881178",
    "deadline": "2027-01-25T23:59:00+05:30"
  },
  {
    "category": "Hackathons",
    "title": "HackNITR 8.0",
    "provider": "National Institute of Technology (NIT), Rourkela",
    "location": "Rourkela",
    "url": "https://unstop.com/hackathons/hacknitr-80-nit-rourkela-1856976",
    "deadline": "2027-01-31T00:00:00+05:30"
  },
  {
    "category": "Internships",
    "title": "Data Analytics Internship",
    "provider": "She Can Foundation",
    "location": "Remote",
    "url": "https://internshala.com/internship/detail/work-from-home-data-analytics-internship-at-she-can-foundation1798114927",
    "reviewBy": "2027-01-09T00:00:00+05:30"
  },
  {
    "category": "Internships",
    "title": "Full Stack Development Internship",
    "provider": "Ikaansh Edutech Private Limited",
    "location": "Delhi NCR",
    "url": "https://internshala.com/internship/detail/full-stack-development-internship-in-delhi-at-ikaansh-edutech-private-limited1798114694",
    "reviewBy": "2027-01-09T00:00:00+05:30"
  },
  {
    "category": "Internships",
    "title": "Machine Learning Internship",
    "provider": "Qubixo",
    "location": "Remote",
    "url": "https://internshala.com/internship/detail/work-from-home-machine-learning-internship-at-qubixo1798089064",
    "reviewBy": "2027-01-09T00:00:00+05:30"
  },
  {
    "category": "Internships",
    "title": "Mobile App Development Internship",
    "provider": "InstaWeb Labs Private Limited",
    "location": "Mumbai",
    "url": "https://internshala.com/internship/detail/mobile-app-development-internship-in-mumbai-at-instaweb-labs-private-limited1798101450",
    "reviewBy": "2027-01-09T00:00:00+05:30"
  },
  {
    "category": "Internships",
    "title": "Python Development Internship",
    "provider": "NayePankh Foundation",
    "location": "Remote",
    "url": "https://internshala.com/internship/detail/work-from-home-python-development-internship-at-nayepankh-foundation1798104206",
    "reviewBy": "2027-01-09T00:00:00+05:30"
  },
  {
    "category": "Internships",
    "title": "QA Testing Internship",
    "provider": "Beamstacks Technologies",
    "location": "Remote",
    "url": "https://internshala.com/internship/detail/work-from-home-qa-testing-internship-at-beamstacks-technologies1798144456",
    "reviewBy": "2027-01-09T00:00:00+05:30"
  },
  {
    "category": "Internships",
    "title": "Software Development Engineering (Web) Internship",
    "provider": "Codetopics India",
    "location": "Remote",
    "url": "https://internshala.com/internship/detail/work-from-home-part-time-software-development-engineering-web-internship-at-codetopics-india1798086415",
    "reviewBy": "2027-01-09T00:00:00+05:30"
  },
  {
    "category": "Internships",
    "title": "Software Development Internship",
    "provider": "Chirpn IT Solutions",
    "location": "Jodhpur",
    "url": "https://internshala.com/internship/detail/software-development-internship-in-multiple-locations-at-chirpn-it-solutions1798116896",
    "reviewBy": "2027-01-09T00:00:00+05:30"
  },
  {
    "category": "Internships",
    "title": "UI/UX Design Internship",
    "provider": "Whatbytes",
    "location": "Remote",
    "url": "https://internshala.com/internship/detail/work-from-home-ui-ux-design-internship-at-whatbytes1798111426",
    "reviewBy": "2027-01-09T00:00:00+05:30"
  },
  {
    "category": "Internships",
    "title": "iOS App Development Internship",
    "provider": "DOI Soft Tech Private Limited",
    "location": "Remote",
    "url": "https://internshala.com/internship/detail/work-from-home-ios-app-development-internship-at-doi-soft-tech-private-limited1798122082",
    "reviewBy": "2027-01-09T00:00:00+05:30"
  },
  {
    "category": "Events",
    "title": "M365 Con",
    "provider": "Event website",
    "location": "Online",
    "url": "https://m365con.net",
    "start": "2027-01-11"
  },
  {
    "category": "Events",
    "title": "JChampions Conference",
    "provider": "Event website",
    "location": "Online",
    "url": "https://jchampionsconf.com",
    "start": "2027-01-21"
  },
  {
    "category": "Events",
    "title": "FUN OCaml",
    "provider": "Event website",
    "location": "Bangalore, India / Online",
    "url": "https://fun-ocaml.com",
    "start": "2027-01-25"
  },
  {
    "category": "Events",
    "title": "Axe-con",
    "provider": "Event website",
    "location": "Online",
    "url": "https://www.deque.com/axe-con",
    "start": "2027-02-23"
  },
  {
    "category": "Events",
    "title": "JavaLand",
    "provider": "Event website",
    "location": "Rust, Germany / Online",
    "url": "https://www.javaland.eu",
    "start": "2027-03-01"
  },
  {
    "category": "Events",
    "title": "INTED",
    "provider": "Event website",
    "location": "Valencia, Spain / Online",
    "url": "https://iated.org/inted",
    "start": "2027-03-09"
  },
  {
    "category": "Events",
    "title": "JSWorld Conference",
    "provider": "Event website",
    "location": "Amsterdam, Netherlands / Online",
    "url": "https://www.jsworldconference.com",
    "start": "2027-03-12"
  },
  {
    "category": "Events",
    "title": "PyCascades",
    "provider": "Event website",
    "location": "Seattle, WA, U.S.A. / Online",
    "url": "https://2027.pycascades.com",
    "start": "2027-03-20"
  },
  {
    "category": "Events",
    "title": "STAREAST",
    "provider": "Event website",
    "location": "Orlando, FL, U.S.A. / Online",
    "url": "https://stareast.techwell.com",
    "start": "2027-04-25"
  },
  {
    "category": "Events",
    "title": "Great International Developer Summit (GIDS)",
    "provider": "Event website",
    "location": "Bangalore, India",
    "url": "https://developersummit.com",
    "start": "2027-04-27"
  },
  {
    "category": "Conferences",
    "title": "API Conference London",
    "provider": "Conference website",
    "location": "London / Online",
    "url": "https://apiconference.net/london",
    "start": "2027-06-07"
  },
  {
    "category": "Conferences",
    "title": "DevOpsCon London",
    "provider": "Conference website",
    "location": "London / Online",
    "url": "https://devopscon.io/london",
    "start": "2027-06-07"
  },
  {
    "category": "Conferences",
    "title": "Devworld Conference",
    "provider": "Conference website",
    "location": "Amsterdam / Online",
    "url": "https://www.devworldconference.com",
    "start": "2027-06-03"
  },
  {
    "category": "Courses",
    "title": "AI for Beginners",
    "provider": "Microsoft",
    "location": "Online",
    "url": "https://github.com/microsoft/AI-For-Beginners",
    "selfPaced": true
  },
  {
    "category": "Courses",
    "title": "Web Development for Beginners",
    "provider": "Microsoft",
    "location": "Online",
    "url": "https://github.com/microsoft/Web-Dev-For-Beginners",
    "selfPaced": true
  },
  {
    "category": "Courses",
    "title": "Data Science for Beginners",
    "provider": "Microsoft",
    "location": "Online",
    "url": "https://github.com/microsoft/Data-Science-For-Beginners",
    "selfPaced": true
  },
  {
    "category": "Workshops",
    "title": "Introduction to GitHub",
    "provider": "GitHub Skills",
    "location": "Online",
    "url": "https://github.com/skills/introduction-to-github",
    "selfPaced": true
  },
  {
    "category": "Workshops",
    "title": "Build a site with GitHub Pages",
    "provider": "GitHub Skills",
    "location": "Online",
    "url": "https://github.com/skills/github-pages",
    "selfPaced": true
  },
  {
    "category": "Workshops",
    "title": "Resolve merge conflicts",
    "provider": "GitHub Skills",
    "location": "Online",
    "url": "https://github.com/skills/resolve-merge-conflicts",
    "selfPaced": true
  }
];

type Filters = {
  category?: string
  query?: string
  mode?: string
  days?: string
  existing?: { officialUrl?: string }[]
}

export function findListings({category, query, mode, days, existing}: Filters, now = Date.now()) {
  const urls = new Set(existing?.map(o => o.officialUrl?.replace(/\/$/, '')))
  const term = query?.trim().toLowerCase()
  return listings.filter(item => {
    if (urls.has(item.url.replace(/\/$/, ''))) return false
    if (category && category !== 'All' && category !== item.category) return false
    const cutoff = item.deadline || item.reviewBy || (item.start && item.start + 'T00:00:00+05:30')
    if (!item.selfPaced && (!cutoff || Date.parse(cutoff) <= now)) return false
    if (days && days !== 'Any' && (!item.deadline || Date.parse(item.deadline) > now + Number(days) * 86400000)) return false
    const format = /\/ Online$/.test(item.location) ? 'Hybrid'
      : ['Online', 'Remote'].includes(item.location) ? 'Online'
      : item.category === 'Internships' ? undefined : 'Offline'
    if (mode && mode !== 'Any' && mode !== format) return false
    return !term || [item.category, item.title, item.provider, item.location, new URL(item.url).hostname]
      .some(value => value.toLowerCase().includes(term))
  })
}
