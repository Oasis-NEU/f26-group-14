import { Link } from 'react-router-dom'
import PageShell from '../components/ui/PageShell'
import TopNav from '../components/ui/TopNav'
import GlassCard from '../components/ui/GlassCard'
import Button from '../components/ui/Button'

// Terms and fraud prevention (SEC-08). Public page, so guests can read it
// before they sign up. Content only: no data loading.
export default function Terms({ session }) {
  return (
    <PageShell variant="gradient">
      <TopNav profileHref={session ? `/profile/${session.user.id}` : '/signin'} />

      {/* <main> marks the page's main content, so screen-reader users can jump straight to it. */}
      <main>
        <h1 className="page-title">Terms &amp; Safety</h1>

        <GlassCard variant="panel">
          <aside className="safety-tips">
            <strong>The short version</strong>
            <ul>
              <li>Pay in person only: cash, Zelle, Cash App, or Venmo.</li>
              <li>Meet in a busy, public spot on campus.</li>
              <li>Never pay before you meet and check the item.</li>
            </ul>
          </aside>

          <h2 className="section-heading">How HuskyExchange works</h2>
          <p>
            HuskyExchange connects Northeastern students who want to buy and sell items with each
            other. We are not a party to any sale. We don&apos;t hold money, process payments, ship
            items, or guarantee that a listing is accurate. Buyers and sellers agree on the price and
            the meetup themselves.
          </p>

          <h2 className="section-heading">In-person payment only</h2>
          <ul>
            <li>There is no payment processing on this site. HuskyExchange will never ask you for a card number.</li>
            <li>Pay when you meet, after you&apos;ve seen the item: cash, Zelle, Cash App, or Venmo.</li>
            <li>Never prepay. Don&apos;t send a deposit, a &quot;hold&quot; fee, or shipping money before meeting.</li>
            <li>Sellers: confirm that a Zelle, Cash App, or Venmo payment has arrived in your own app before you hand the item over.</li>
          </ul>

          <h2 className="section-heading">Meet safely</h2>
          <ul>
            <li>Meet at a busy, public spot on campus, like the meetup spots listed for your campus.</li>
            <li>Meet during the day when you can, and tell a friend where you&apos;re going.</li>
            <li>Check the item works before you pay.</li>
            <li>If something feels off, leave. No sale is worth your safety.</li>
          </ul>

          <h2 className="section-heading">Common scams</h2>
          <ul>
            <li><strong>Overpayment or refund requests.</strong> Someone &quot;accidentally&quot; sends too much and asks you to send the difference back. The original payment is usually fake or gets reversed.</li>
            <li><strong>Moving off-platform.</strong> Pressure to switch to text, WhatsApp, or another site right away, often to skip the campus meetup.</li>
            <li><strong>Prices that are too good to be true.</strong> A new laptop for $50 is almost always bait for a prepayment.</li>
            <li><strong>Asking for codes or passwords.</strong> Nobody needs your verification code, password, or Northeastern login to buy or sell. HuskyExchange will never ask for them.</li>
            <li><strong>Fake payment screenshots.</strong> A screenshot is not a payment. Check your own Zelle, Cash App, or Venmo balance.</li>
          </ul>

          <h2 className="section-heading">Your responsibilities</h2>
          <ul>
            <li>You must be a current Northeastern student with a @northeastern.edu email.</li>
            <li>List only items you own and are allowed to sell, and describe them honestly.</li>
            <li>Don&apos;t list anything illegal, dangerous, or against Northeastern policy.</li>
            <li>Don&apos;t harass, threaten, or scam other users. We may remove listings or accounts that break these rules.</li>
          </ul>

          <div className="hero-actions">
            <Button as={Link} to="/feed" variant="primary">Browse items</Button>
          </div>
        </GlassCard>
      </main>
    </PageShell>
  )
}
