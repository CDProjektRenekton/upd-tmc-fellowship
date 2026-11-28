import Image from 'next/image';
import Backdrop from '@/components/Backdrop';
import Countdown from '@/components/Countdown';
import Fellowship from '@/components/Fellowship';
import RegistrationForm from '@/components/form/RegistrationForm';
import { ArrowRight, Calendar, Clock, Facebook, Gift, Globe, Mail, MapPin } from '@/components/Icons';
import Ribbons from '@/components/Ribbons';
import Splash from '@/components/Splash';
import Stars from '@/components/Stars';
import TicketQR from '@/components/TicketQR';
import { EVENT } from '@/lib/config';
import { publicSiteUrl } from '@/lib/site';

const PHOTOS = [
  { src: '/art/photo-3.webp', w: 820, h: 461, cls: 'ph-a' },
  { src: '/art/photo-1.webp', w: 900, h: 600, cls: 'ph-b' },
  { src: '/art/photo-2.webp', w: 666, h: 324, cls: 'ph-c' },
  { src: '/art/photo-4.webp', w: 615, h: 410, cls: 'ph-d' },
  { src: '/art/photo-5.webp', w: 900, h: 506, cls: 'ph-e' },
];

export default function Home() {
  const site = publicSiteUrl();
  return (
    <>
      <Backdrop />
      <Splash />
      <main className="page">
        <header className="hero">
          {/* the pubmat's collage of TMC moments, washed in wine behind the title */}
          <div className="hero-collage" aria-hidden="true">
            {PHOTOS.map((p) => (
              <Image key={p.src} src={p.src} alt="" width={p.w} height={p.h} className={`hero-photo ${p.cls}`} priority />
            ))}
          </div>
          <Ribbons />
          <Stars />

          <div className="hero-inner">
            <div className="hero-seals">
              <Image src="/up-seal.png" alt="University of the Philippines" width={480} height={480} priority />
              <Image src="/tmc-logo.png" alt="UP Technology Management Center" width={400} height={400} priority />
            </div>
            <p className="hero-org">
              <span>{EVENT.university}</span>
              <span>{EVENT.center}</span>
            </p>
            {/* the script with the tagline tucked into its lower curve, as on the pubmat */}
            <div className="hero-mark">
              <h1 className="hero-title">
                <span className="sr-only">UPD TMC Fellowship</span>
                <Fellowship className="hero-script" />
              </h1>
              <div className="hero-sub">
                <p className="hero-tagline">{EVENT.taglineLower}</p>
                <ul className="hero-audience" aria-label="Who's invited">
                  {EVENT.audience.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="hero-meta">
              <ul className="hero-when" aria-label="When and where">
                <li>
                  <Calendar width={26} height={26} />
                  <span>
                    <b>
                      {EVENT.weekday}, {EVENT.dateShort}
                    </b>
                    {EVENT.time}
                  </span>
                </li>
                <li>
                  <MapPin width={26} height={26} />
                  <span>{EVENT.venue}</span>
                </li>
              </ul>
              <Countdown />
            </div>

            <aside className="rsvp-today" aria-labelledby="rsvp-today-title">
              <div className="rsvp-today-qr">
                <TicketQR value={site} ink="#15110f" label="QR code that opens this RSVP page on your phone" />
                <small>Scan to RSVP on your phone</small>
              </div>
              <div className="rsvp-today-body">
                <h2 id="rsvp-today-title">RSVP today!</h2>
                <p>{EVENT.bring}</p>
                <a className="btn btn-gold rsvp-today-btn" href="#rsvp">
                  RSVP now
                  <ArrowRight width={18} height={18} />
                </a>
              </div>
            </aside>
          </div>

          <div className="hero-building" aria-hidden="true">
            <Image src="/art/building.webp" alt="" width={1800} height={877} priority sizes="(max-width: 900px) 160vw, 100vw" />
          </div>
        </header>

        <section className="welcome" aria-labelledby="welcome-title">
          <p className="eyebrow">You&rsquo;re invited</p>
          <h2 id="welcome-title" className="welcome-title">
            Come together. <em>Catch up.</em> Come home.
          </h2>
          <p className="welcome-lead">
            Join the <b>UPD Technology Management Center (TMC) Fellowship</b> for an evening filled with good company, familiar faces, new memories, and a little holiday cheer.
          </p>
          <p className="welcome-lead">{EVENT.welcome}</p>
          <div className="welcome-details">
            <div>
              <Calendar />
              <span>
                <b>{EVENT.dateLong}</b>
                <small>{EVENT.weekday}</small>
              </span>
            </div>
            <div>
              <Clock />
              <span>
                <b>{EVENT.time}</b>
                <small>Philippine time</small>
              </span>
            </div>
            <div>
              <MapPin />
              <span>
                <b>{EVENT.venue}</b>
                <small>{EVENT.venueDetail}</small>
              </span>
            </div>
          </div>
          <p className="welcome-bring">
            <Gift width={22} height={22} />
            <span>{EVENT.bring}</span>
          </p>
          <p className="welcome-note">
            Complete this form to confirm your attendance. Know someone who should be there, too? Share the invitation and bring them along.
          </p>
        </section>

        <RegistrationForm />

        <footer className="page-foot">
          <Fellowship className="foot-script" shine={false} />
          <p className="foot-stay">Stay connected for further announcements and updates!</p>
          <ul className="foot-links">
            <li>
              <a href={EVENT.facebookUrl} target="_blank" rel="noopener noreferrer">
                <Facebook width={18} height={18} />
                {EVENT.facebookLabel}
              </a>
            </li>
            <li>
              <a href={`mailto:${EVENT.contactEmail}`}>
                <Mail width={18} height={18} />
                {EVENT.contactEmail}
              </a>
            </li>
            <li>
              <a href={EVENT.websiteUrl} target="_blank" rel="noopener noreferrer">
                <Globe width={18} height={18} />
                {EVENT.websiteLabel}
              </a>
            </li>
          </ul>
          <p className="foot-motto">{EVENT.motto}</p>
          <p className="foot-org">Technology Management Center · University of the Philippines Diliman</p>
        </footer>
      </main>
    </>
  );
}
