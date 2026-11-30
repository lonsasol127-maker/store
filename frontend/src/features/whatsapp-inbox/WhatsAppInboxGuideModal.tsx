type Props = {
  onClose: () => void;
  onNewChat: () => void;
  onOpenSetup: () => void;
};

export function WhatsAppInboxGuideModal({ onClose, onNewChat, onOpenSetup }: Props) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm">
      <div className="card w-full max-w-xl p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <GuideModalHeader onClose={onClose} />
        <GuideModalBody onOpenSetup={onOpenSetup} />
        <GuideModalFooter onClose={onClose} onNewChat={onNewChat} />
      </div>
    </div>
  );
}

function GuideModalHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className="font-display text-[20px] font-extrabold text-ink">How to send WhatsApp messages</h3>
        <p className="text-[12.5px] text-muted mt-0.5">Meta Cloud API · your Business account</p>
      </div>
      <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
        ×
      </button>
    </div>
  );
}

function GuideModalBody({ onOpenSetup }: { onOpenSetup: () => void }) {
  const blocks = [
    {
      title: '1. Connect Meta',
      body: (
        <>
          Open{' '}
          <button type="button" className="text-sky2 font-semibold underline" onClick={onOpenSetup}>
            WhatsApp setup
          </button>
          , copy the webhook URL into Meta, enter your Phone Number ID, and save.
        </>
      ),
      className: 'bg-sky2/10 border border-sky2/20',
    },
    {
      title: '2. Reply to customers',
      body: 'Search a thread, type a reply, press Send. Quick chips pre-fill booking and win-back copy.',
      className: 'bg-emerald-50 border border-emerald-200',
    },
    {
      title: '3. New number (+1)',
      body: 'Start a chat by phone. Meta allows free-form replies inside the 24h customer-care window, otherwise use approved templates from Marketing.',
      className: 'bg-violet-50 border border-violet-200',
    },
    {
      title: '4. Twenty-four hour rule',
      body: 'After 24h without a customer reply, use Marketing templates or quick chips, then send from Inbox or Marketing.',
      className: 'bg-[#D13095]/10 border border-[#D13095]/20',
    },
  ];

  return (
    <div className="space-y-3 mt-4 text-[12.5px] text-secondary">
      {blocks.map((b) => (
        <div key={b.title} className={`rounded-2xl p-3.5 ${b.className}`}>
          <div className="font-bold text-ink mb-1">{b.title}</div>
          <div className="leading-relaxed">{b.body}</div>
        </div>
      ))}
    </div>
  );
}

function GuideModalFooter({ onClose, onNewChat }: { onClose: () => void; onNewChat: () => void }) {
  return (
    <div className="flex justify-end gap-2 mt-5">
      <button type="button" className="btn-ghost" onClick={onClose}>
        Close
      </button>
      <button type="button" className="btn-primary" onClick={onNewChat}>
        New message (+1)
      </button>
    </div>
  );
}