// What tanks say. One line each; {name} becomes the other tank's name.
// Add as many as you like: each list is dealt like a deck, so nothing repeats until the list runs out.
(function (root) {
  const S = root.Scorch;
  const list = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean);

  // Chatter setting. rate multiplies how often tanks speak.
  S.CHATTER = [
    { id: 'off', name: 'Silent', rate: 0 },
    { id: 'quiet', name: 'Quiet', rate: 0.4 },
    { id: 'normal', name: 'Normal', rate: 1 },
    { id: 'chatty', name: 'Mouthy', rate: 1.8 },
  ];

  // Lines any tank may use.
  S.SAY = {
    // Launching something, scribbled-on-the-shell style.
    fire: list(`
      Incoming! Well, outgoing.
      If you can read this, duck.
      We tried calling first.
      Final notice enclosed.
      Second notice. The first one missed.
      Return to sender? Please don't.
      Diplomacy has left the chat.
      The talks did not go well.
      This is what plan B looks like.
      It's about your tank's extended warranty.
      Your tank's warranty expires in 3, 2...
      Your warranty does not cover this.
      Contents: one opinion, strongly held.
      Open immediately. You won't have a choice.
      Some assembly undone.
      Batteries not included. Shrapnel is.
      This side toward {name}.
      To {name}, with all my love and powder.
      Dear {name}, please find attached.
      {name}, you have one new message.
      Knock knock, {name}.
      Free delivery on all orders, {name}!
      Signature required, {name}.
      {name}, is this still your address?
      Sorry we missed you, {name}. Trying again.
      Express post for {name}!
      If undelivered, try the next hill.
      Do not bend, fold or stand under.
      Handle with care. Too late.
      Gravity, take the wheel.
      Wind, do your thing.
      I did the math this time.
      I skipped the math this time.
      Carry the two... fire!
      Fore!
      Hold still a second.
      Say hi to the crater for me.
      Oops in advance.
      Your hill or mine?
      Terms and conditions apply.
      Your call is important to us. Please hold.
      This shot may be recorded for training.
      Rated E for Everyone Nearby.
      Made with 100% recycled missiles.
      My therapist said to let things go.
      Landscaping service!
      Free crater with every purchase.
      You ordered the large hole, right?
      One hole, extra deep, coming up.
      Look up. No, more up.
      Catch!
      Think of it as a firm handshake.
      Sent from my tank.
      This could have been an email.
      Per my last missile...
      Just circling back, {name}.
      Unsubscribe from THIS, {name}.
      Results may vary. Craters won't.
      Best before: impact.
      Nothing personal. It's a very general missile.
      What goes up has your name on it, {name}.
      I aim to please. Mostly I aim.
      Four out of five craters recommend me.
      Going out of business! Yours, {name}.
      Special offer, ends on landing.
      Please rate your explosion afterwards.
    `),
    // Launching something enormous.
    big: list(`
      You may want to move. To another map.
      I was saving this for a special occasion.
      This one came with its own postcode.
      Sunscreen recommended, {name}.
      The big one? In THIS economy?
      I read the manual. It just said "run".
      Everybody say cheese.
      Overkill is just kill with enthusiasm.
      The hill had a good run.
      Goodbye, scenery.
      Somebody cancel the picnic.
      This one voids everybody's warranty.
      My accountant cried when I bought this.
      I'd stand back, but there isn't enough back.
      It seemed smaller in the catalogue.
      Size isn't everything. It is most things.
    `),
    // Launching something that burns.
    hot: list(`
      Who ordered extra crispy?
      I brought the barbecue. You bring the tank.
      It's a dry heat.
      Marshmallows ready, everyone.
      Heating repair for {name}?
      Serving suggestion: well done.
      Stop, drop and roll, {name}. You have treads.
      Spicy delivery for {name}.
      Winter is cancelled.
      I'd open a window, {name}.
    `),
    // Launching a heap of earth.
    dirt: list(`
      I got you some land, {name}.
      Dinner's on me. Dirt's on you.
      Free topsoil!
      You looked cold, {name}. Have a hill.
      Now you're a gardener, {name}.
      Real estate is falling this year.
      Hide and seek. You hide, {name}.
      It's a facial, {name}. Relax.
      Moving mountains, one at a time.
    `),
    // Settling an old score.
    grudge: list(`
      Remember me, {name}?
      This is for last time, {name}.
      I saved this one for you, {name}.
      {name}! You owe me a paint job.
      Nothing personal, {name}. Wait, yes it is.
      I wrote your name on this one, {name}. Twice.
      See my previous missile, {name}.
      I kept the receipt, {name}.
      I have a list, {name}. It's you.
      We need to discuss your behaviour, {name}.
      {name}, your past is calling. Collect.
      I forgive you, {name}. The missile doesn't.
      I've been rehearsing this, {name}.
      Payback, {name}, plus interest.
      {name}, this is your performance review.
      I never forget a turret, {name}.
      You dented the wrong tank, {name}.
      Overdue account for {name}!
      Regarding your complaint, {name}: no.
      My lawyer said "don't". My gunner said "do".
    `),
    // Taking a point-blank shot out of spite.
    dare: list(`
      This may hurt us both, {name}. Worth it.
      I know how close we are, {name}. Good.
      If I go, you go first, {name}.
      Safety distance? Not for you, {name}.
      I can live with this, {name}. Probably.
      We're neighbours, {name}. Were.
      My insurance covers spite, {name}.
      Minimum range is a suggestion, {name}.
      {name}, let's both make a bad decision.
    `),
    // Destroying someone.
    gloat: list(`
      Goodnight, {name}.
      Was that your good tank, {name}?
      I felt that from here, {name}.
      One less invoice to worry about.
      {name} is now a scenic crater.
      Please hold your applause.
      Delivered. No signature needed.
      {name} has left the battlefield.
      Turned {name} off. Didn't turn {name} back on.
      Somebody sweep up {name}, please.
      {name}, consider yourself landscaped.
      Next customer, please!
      I'd like to thank gravity.
      Nice crater, {name}. Very you.
      I'll be signing shell casings later.
      And that's why we duck, {name}.
      Put that one on the fridge.
      Try turning it off and... oh.
      That's coming off your resale value, {name}.
      {name} won't need that parking space.
      Even the hill winced.
      Thank you for playing, {name}.
      Any questions, {name}? No? Good.
      {name}, some parts of you were excellent.
    `),
    // Destroying the rival a grudge was about.
    avenged: list(`
      We are even now, {name}.
      I told you I kept a list, {name}.
      Grudge settled. Next!
      That was for earlier, {name}.
      Paid in full, {name}.
      Crossing {name} off in pen.
      I feel so much lighter now.
      Closure. Loud, loud closure.
      Apology accepted, {name}.
      Best served ballistic.
      I'll sleep well tonight, {name}.
      What was I even mad about? Oh well.
      Debt collected, {name}.
    `),
    // Hurting yourself.
    oops: list(`
      Nobody saw that.
      That was a test. Of me.
      I am my own worst enemy.
      Who put me there?
      Note to self: other direction.
      I'd like to report myself.
      Just checking my armour. It's bad.
      Strategic self-inconvenience.
      Can I return this missile?
      I've made a small navigational error.
      Ow. Friendly fire isn't.
      That's going on my permanent record.
      In my defence, I had none.
      Let's call that a practice round.
      Boomerang mode. As designed.
    `),
    // Destroying yourself.
    selfkill: list(`
      I regret one thing. That.
      Technically, I hit someone.
      Aim was never the plan.
      At least I died to the best.
      Cut out the middleman.
      I'd like a second opinion on that angle.
      Nobody beats me but me.
      I have been outplayed. By physics.
      Please don't put that on the plaque.
      Saved you all the trouble.
      Minimum range, you say?
      I'd do it again. I can't, but I would.
    `),
    // Being hit.
    ouch: list(`
      You are on my list, {name}.
      I will remember that, {name}.
      Rude, {name}. Very rude.
      That was fresh paint, {name}!
      Oh, it is on, {name}.
      {name}, we need to talk. Loudly.
      I just had that dent fixed!
      That'll buff out. That will NOT buff out.
      Hey! I was using that armour.
      I'm telling the hill about you, {name}.
      Is that how we say hello now, {name}?
      My warranty call just got awkward.
      Ow. And also: how dare you.
      I liked that bolt, {name}.
      You'll be hearing from my barrel, {name}.
      Enjoy that, {name}. It's my turn soon.
      Noted, {name}. Underlined, too.
      I needed that tread, {name}!
      One star, {name}. Would not be hit again.
      Something important just fell off.
      Okay, who gave {name} ammunition?
    `),
    // Nearly being hit.
    phew: list(`
      Ha! Missed me, {name}.
      I felt the breeze on that one.
      Do that again and I will flinch.
      Lovely crater. Wrong address.
      My whole life flashed by. Mostly dirt.
      Wrong number, {name}.
      So close, {name}. Do try worse next time.
      Thanks for the new pool, {name}.
      I'd clap, {name}, but no hands.
      Were you aiming at the ground? Nailed it.
      Warm. Warmer. Please stop there.
      I think that was meant for me.
      Free haircut!
      Careful, {name}, someone lives here.
      I wasn't scared. That's coolant.
      Undeliverable. Try again, {name}.
      My paint just stood up on end.
    `),
    // Shield took all of it.
    shielded: list(`
      Shield: worth every penny.
      Tickles, {name}.
      Is that all you brought, {name}?
      Knock knock. Nobody home.
      Your message could not be delivered, {name}.
      Blocked and reported, {name}.
      No soliciting, {name}.
      Did someone tap me?
      Bubble 1, {name} 0.
      Best purchase I ever made.
      Extended warranty: activated.
      Please don't tap on the glass, {name}.
      Boing. That's all you get, {name}.
    `),
    // Hitting nothing at all.
    miss: list(`
      Warning shot. Obviously.
      That hill had it coming.
      The wind moved. Not my fault.
      I was aiming near you.
      Take that, geology!
      I meant to put a pond there.
      Who moved the planet?
      Phase one complete. Don't ask.
      That one was decorative.
      Confirmed: there is ground over there.
      Close! In a larger sense.
      My barrel is still warming up.
      The brochure said "guided".
      Delivered to a neighbour.
      I blame the previous owner.
      Lost in the post, I expect.
    `),
    // Last words.
    die: list(`
      Worth it.
      I just paid this thing off!
      Tell my treads I love them.
      I blame the wind.
      Well, that was loud.
      I meant to do that.
      Should have bought the shield.
      Avenge me. Or don't.
      Is it warm in here?
      Rude.
      I should have taken that warranty call.
      Delete my range history.
      I had two payments left!
      So THAT'S what that light meant.
      This is coming out of my deposit.
      Tell the hill I'm sorry.
      Does anyone have a spare everything?
      Not the face! Not the turret!
      I want a recount.
      I was going to buy a parachute tomorrow.
      See you next round, {name}.
      Well played, {name}. I hate it.
      {name}, you'll get my cleaning bill.
      I'm not mad, {name}. I'm in pieces.
      Good shot, {name}. Terrible manners.
      Tank you, and goodnight.
      Out of office, effective immediately.
      Someone water my plants.
      I'd like to speak to the manager.
    `),
  };

  // Each skill level's own voice. mix: how often it uses these instead of the shared lines above.
  // rate: how talkative it is. A kind missing here falls back to the shared lines, or for a mix of 1, to its own 'fire'.
  S.VOICES = {
    // Cheerfully clueless.
    moron: { mix: 0.8, rate: 1.1, lines: {
      fire: list(`
        Which end does it come out of?
        I pressed the shiny one!
        Bye bye, little missile!
        Is up the blue part?
        Is it my turn? Is it still my turn?
        I closed both eyes to aim better.
        Eleventy degrees. Fire!
        Everyone look at me!
        What does this lever d...
        I'm helping!
        My tank goes boom now.
        Go find a friend, missile!
        I licked it for luck.
        Wind is just sky being pushy.
        I counted to ten. I skipped some.
        Does anyone know where I'm pointing?
        The instructions had too many words.
        This one's shaped like a carrot!
      `),
      grudge: list(`
        {name} was mean! I think. Was it {name}?
        I'm mad at you, {name}! What did you do?
        {name}! I spelled your name wrong on this!
        I remembered, {name}! I wrote it on my hand!
        You're going in my bad book, {name}. I can't read.
      `),
      gloat: list(`
        I did it! What did I do?
        {name}? Where'd you go, {name}?
        Was that me? That was me!
        Do I win a fish?
        Oh no, {name} fell apart!
        Again! Again!
        Mum! I hit one!
        I was aiming at a cloud.
      `),
      avenged: list(`
        Got you back, {name}! For... the thing!
        Now we're friends again, {name}! {name}?
        I was so mad I forgot why.
        Ha! Even Steven, {name}. Who's Steven?
      `),
      oops: list(`
        I found me!
        Ow! Who did that? Me? Ow!
        The missile came home!
        Hey, that's where I keep my tank!
        Up is also down. Good to know.
        I'm winning at hitting me!
      `),
      selfkill: list(`
        Did I win?
        I got one! Oh.
        That was the wrong button. Or the right one?
        Next time I'll point it away.
        I hid it under me so nobody could take it.
      `),
      ouch: list(`
        Ow! Do it again! No, wait.
        Something bit me!
        Hey {name}, you dropped this! On me!
        That's my favourite side!
        Is my tank supposed to have a window there?
        Did it just rain a tank?
        Stop it, {name}, or I'll count to three. Five.
      `),
      phew: list(`
        Ooh, fireworks!
        Pretty! Do another, {name}!
        Bless you, {name}.
        Did somebody knock?
        Hi, {name}! I'm over here!
        A hole! Is it for me?
      `),
      shielded: list(`
        I live in a bubble now!
        It went bonk!
        I thought this was a lampshade.
        Ha! My tank is allergic to missiles.
      `),
      miss: list(`
        Yay! I hit the outside!
        I got the ground! Is that good?
        Goal!
        Where did it go? Did anyone see it?
        The mountain started it.
        I never liked that bit of floor.
      `),
      die: list(`
        My tank is all lumpy now.
        Is this the bonus round?
        I can see my house from here! Oh, that WAS it.
        Did I leave the oven on?
        I have more pieces than before! Winning!
        Can I get out now?
        Somebody hold my wheel.
        Good game, {name}! What are we playing?
      `),
    } },

    // Swaggering gunslinger who never checks the wind.
    shooter: { mix: 0.6, rate: 1, lines: {
      fire: list(`
        Watch and learn, folks.
        Wind? What wind?
        Straight from the hip.
        I don't miss. Often. Lately.
        This battlefield ain't big enough, {name}.
        Deadeye, they call me. Well, I do.
        Draw, {name}!
        Reach for the sky, {name}. It's reaching back.
        High noon somewhere.
        Aiming's for folks with doubts.
        Hold my sarsaparilla.
        I could do this blindfolded. Might've been.
        Say when, {name}. Too late.
        One shot. That's all I ever need. Usually nine.
        Mosey along, missile.
        There's a new sheriff on this hill.
      `),
      big: list(`
        Brought the big iron today.
        This one's got a kick like a mule.
        Yeehaw, and I mean that sincerely.
      `),
      grudge: list(`
        You and me, {name}. Again.
        I've got a wanted poster of you, {name}.
        Ain't nobody dents my tank twice, {name}.
        Turn around slow, {name}.
      `),
      dare: list(`
        Close enough to see your rivets, {name}.
        Ten paces? Two will do, {name}.
      `),
      gloat: list(`
        Blows smoke off barrel.
        And I wasn't even looking, {name}.
        Fastest barrel on this hill.
        Another notch on the turret.
        Called it. Somebody write that down.
        They'll sing songs about that one, {name}.
        Happy trails, {name}.
      `),
      avenged: list(`
        Told you I'd be back, {name}.
        Justice, frontier style.
        That's for the paint, {name}.
      `),
      oops: list(`
        Quickest draw. Wrong holster.
        Shot my own foot. Tread. Whatever.
        That was a warning to myself.
      `),
      selfkill: list(`
        Beat myself to the draw.
        Only one tank could take me down.
      `),
      ouch: list(`
        Lucky shot, {name}. Mine are skill.
        You'll need more than that, partner.
        Them's fighting shells, {name}.
        Just a flesh wound. Steel wound.
        You scuffed my good side, {name}.
      `),
      phew: list(`
        My grandma shoots straighter, {name}.
        Didn't even spill my coffee.
        You call that a draw, {name}?
      `),
      shielded: list(`
        Bulletproof. Like my confidence.
        Save your powder, {name}.
      `),
      miss: list(`
        The sun was in my eyes.
        Fine, there's wind.
        I hit exactly what I hit.
        Somebody bumped my elbow.
        Had to let you feel included.
        That cactus was looking at me funny.
      `),
      die: list(`
        Bury me with my barrel on.
        Outdrawn. Me. Unbelievable.
        Tell 'em it took ten of you.
        Ride on without me.
        You got lucky, {name}. Real lucky.
      `),
    } },

    // Walks its shots in and narrates the process.
    tosser: { mix: 0.6, rate: 1, lines: {
      fire: list(`
        A bit left. A bit more. Maybe.
        This is just a sighting shot.
        Rough draft, coming through.
        Attempt number... never mind.
        I'll fix it on the next one.
        Getting warmer, {name}.
        Third time's the charm. Or sixth.
        Let's try it with more oomph.
        New plan. Same as the old plan, but left.
        Don't judge this one, it's a prototype.
        Version two! Now with fewer mistakes.
        I've made notes since last time.
        Stay right there, {name}, I've nearly got it.
        Nudge, nudge, boom.
        If at first you don't succeed, reload.
        Trial, meet error.
      `),
      big: list(`
        Let's skip ahead a few steps.
        With this one, near is fine.
        Rounding up.
      `),
      grudge: list(`
        I've been practising on your behalf, {name}.
        You're my favourite project, {name}.
        I'll get there eventually, {name}.
      `),
      dare: list(`
        At this range even I can't miss, {name}.
        No sighting shot needed, {name}.
      `),
      gloat: list(`
        See? It's a process, {name}.
        Practice makes crater.
        Final draft submitted, {name}.
        Finally! I mean, naturally.
        Worth all the revisions, {name}.
        Eighth first try!
        Persistence, {name}. Look it up.
      `),
      avenged: list(`
        Slow and steady, {name}.
        Told you I'd get round to it, {name}.
        Ticked off the to-do list.
      `),
      oops: list(`
        Overcorrected.
        Wrong direction. Making a note.
        Well, now I know my own range.
        Undo. Undo!
      `),
      selfkill: list(`
        Back to the drawing board. Permanently.
        I may have adjusted too much.
      `),
      ouch: list(`
        But I'd nearly worked you out, {name}!
        Hey, I was still calibrating!
        You've jogged my dials, {name}.
        Now I have to start over!
        First try, {name}? Show-off.
      `),
      phew: list(`
        Bit long, {name}. Try less power.
        Keep at it, {name}! It's how I learned.
        Ah, a fellow beginner.
      `),
      shielded: list(`
        Try a different angle, {name}. I always do.
        Good test of the shield, thanks.
      `),
      miss: list(`
        Useful data.
        Good, now I know where not to aim.
        Less of that, more of the other.
        Adjusting. Adjusting. Still adjusting.
        Closer than last time. Don't measure.
        Bracketed it! In a wide bracket.
        That was the control group.
      `),
      die: list(`
        One more try and I had you.
        I'd just got my eye in!
        But I was improving!
        I'd like to try that round again.
        Send my notes to someone patient.
      `),
    } },

    // A connoisseur of munitions.
    chooser: { mix: 0.6, rate: 1, lines: {
      fire: list(`
        An excellent choice, if I say so myself.
        This one pairs well with {name}.
        I agonised over this selection.
        The right tool for the job, {name}.
        Tonight's special is falling from above.
        Notes of oak, smoke and regret.
        Selected especially for you, {name}.
        A cheeky little number from the lower shelf.
        Hand-picked this morning.
        I considered nine others, {name}.
        Served at terminal velocity.
        Bold opening. Explosive finish.
        May I recommend the shrapnel?
        Locally sourced gunpowder.
        It was this or the beige one.
        Presentation is everything, {name}.
      `),
      big: list(`
        From my private collection.
        The chef's signature dish.
        One doesn't open this for just anyone, {name}.
      `),
      hot: list(`
        Flambéed at your table, {name}.
        A warm, lingering finish.
      `),
      dirt: list(`
        An earthy choice.
        Rich, loamy, and all over you, {name}.
      `),
      grudge: list(`
        I set this one aside for you, {name}.
        Revenge, {name}. The house speciality.
        I've kept your table, {name}.
      `),
      dare: list(`
        Best enjoyed at close quarters, {name}.
        Table for two, {name}?
      `),
      gloat: list(`
        A tasteful finish, {name}.
        And I didn't even need the expensive one.
        Impeccable pairing.
        Compliments to the gunner.
        Exquisite. Would fire again.
        Your bill, {name}.
        Simple. Elegant. Loud.
      `),
      avenged: list(`
        Best served cold, {name}. I improvised.
        That settles the bill, {name}.
        A satisfying aftertaste.
      `),
      oops: list(`
        I seem to have ordered for myself.
        Not to my taste at all.
        Send it back. Send it BACK.
      `),
      selfkill: list(`
        A poor selection, in hindsight.
        I should have read the label.
      `),
      ouch: list(`
        A crude choice of weapon, {name}.
        THAT'S what you went with, {name}?
        Bargain-bin munitions, {name}?
        No finesse, {name}. None.
        I didn't order this.
      `),
      phew: list(`
        Overpriced and underdelivered, {name}.
        I'd ask for a refund, {name}.
        Decent bouquet. Poor aim.
      `),
      shielded: list(`
        I chose the shield to match my eyes.
        Quality always tells, {name}.
      `),
      miss: list(`
        I'd like to change my order.
        Clearly the wrong vintage.
        The hill has terrible taste.
        It looked better in the brochure.
        Corked, I'm afraid.
      `),
      die: list(`
        I should have picked the shield.
        At least use the good missiles, {name}.
        Zero stars. Dreadful ambience.
        Cancel my subscription to the catalogue.
        And I hadn't tried the napalm yet.
      `),
    } },

    // Insufferable expert.
    spoiler: { mix: 0.6, rate: 1, lines: {
      fire: list(`
        Spoiler: this one lands.
        I already know how this ends, {name}.
        Wind accounted for. You're welcome.
        Actually, it's pronounced "parabola".
        Don't bother moving, {name}. I checked.
        I'd explain the trajectory, but time is short.
        Skip to the end, {name}.
        You'll want to look surprised, {name}.
        I've read ahead. You're not in it, {name}.
        Fun fact: you're standing on the X.
        This will be on the test, {name}.
        Watch closely, there's a twist.
        As any schoolchild knows: duck.
        The plot thickens. Then it explodes.
        Let me save you some suspense, {name}.
        I could show my working, {name}.
      `),
      big: list(`
        Here comes the big finale.
        The hill doesn't survive this chapter.
        Brace for the plot hole.
      `),
      grudge: list(`
        You had this coming in act one, {name}.
        I foreshadowed this, {name}.
        Remember that hit, {name}? I cited it.
      `),
      dare: list(`
        I've done the risk assessment, {name}. Still yes.
        We may both be written out, {name}.
      `),
      gloat: list(`
        As I predicted, {name}.
        You'd have liked the ending, {name}.
        I did tell you, {name}.
        And that's the end of your arc, {name}.
        Correct again. It's exhausting.
        Textbook. I've corrected that textbook.
        No sequel for you, {name}.
      `),
      avenged: list(`
        And so the subplot is resolved.
        Quod erat demolished, {name}.
        You really should have seen that coming, {name}.
      `),
      oops: list(`
        That was a deliberate demonstration.
        I was testing whether you'd notice.
        The theory was sound.
      `),
      selfkill: list(`
        Even I didn't guess that ending.
        Technically, I was right about the wind.
      `),
      ouch: list(`
        I saw that coming. I just didn't move.
        Statistically, {name}, you were due one.
        A fluke, {name}. I can prove it.
        Your method was wrong, {name}. Your answer wasn't.
        Actually, that hurt.
      `),
      phew: list(`
        Two degrees less, {name}. Honestly.
        You forgot the wind, {name}.
        See me after the round, {name}.
        I could have told you that would miss.
        Show your working, {name}.
      `),
      shielded: list(`
        Predictable, {name}.
        I raised this three moves ago.
      `),
      miss: list(`
        That is not what the numbers said.
        Technically within tolerance.
        Correct angle. Incorrect planet.
        A rounding error. A round one.
        The hill was a red herring.
      `),
      die: list(`
        Now THAT I didn't see coming.
        Don't tell anyone how it ends.
        Well, actu-
        That contradicts all my research.
        Killed off mid-season. Typical.
      `),
    } },

    // Few words, no feelings. Never uses the shared lines.
    cyborg: { mix: 1, rate: 0.75, lines: {
      fire: list(`
        Firing.
        Target: {name}.
        Solution found.
        Calculated.
        {name}. Acquired.
        Do not move.
        Moving will not help.
        Executing.
        Probability: high.
        Impact imminent.
        Adjust expectations, {name}.
        Resistance noted.
        Shell away.
        Outcome determined.
        Begin delivery.
        Correcting {name}.
      `),
      big: list(`
        Maximum yield.
        Terrain is expendable.
        Subtlety not required.
        Recommend shade.
      `),
      hot: list(`
        Applying heat.
        Ignition.
        Temperature will rise.
      `),
      dirt: list(`
        Burying {name}.
        Relocating soil.
        Darkness, {name}.
      `),
      grudge: list(`
        {name}. Priority one.
        Damage log: {name}.
        Memory is permanent, {name}.
        Returning damage, {name}.
        I do not forget.
        Balance owed, {name}.
      `),
      dare: list(`
        Risk accepted.
        Loss acceptable. Yours first, {name}.
        Self-preservation: disabled.
        Proximity irrelevant, {name}.
      `),
      gloat: list(`
        {name}: offline.
        Target removed.
        Expected.
        Next.
        One fewer.
        {name} deleted.
        Efficient.
        As computed.
      `),
      avenged: list(`
        Balance restored.
        Entry closed: {name}.
        Debt cleared, {name}.
        Grudge file deleted.
      `),
      oops: list(`
        Error.
        Recalculating.
        Unexpected self.
        That is not in the log.
      `),
      selfkill: list(`
        Fatal error: me.
        Logic flaw found.
        Unwise.
        Miscalculated.
      `),
      ouch: list(`
        Damage recorded.
        Noted, {name}.
        Irrelevant.
        {name}. Added to queue.
        Hull compromised. Mood unchanged.
        You will regret that, {name}.
        Pain: simulated.
      `),
      phew: list(`
        Inaccurate.
        Error margin: large.
        Disappointing, {name}.
        No threat.
        Try mathematics, {name}.
      `),
      shielded: list(`
        Ineffective.
        Shield holding.
        Wasted, {name}.
        Denied.
      `),
      miss: list(`
        Anomaly.
        Impossible.
        Wind: noted.
        Will not recur.
      `),
      die: list(`
        Shutting down.
        Unacceptable.
        Signal lost.
        Backup... not found.
        Well computed, {name}.
        End of line item.
        I felt that. Curious.
        Power: zero.
      `),
    } },
  };
})(typeof window !== 'undefined' ? window : globalThis);
