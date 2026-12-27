#include "OscFeed.h"
#include <cmath>
#include <utility>

namespace engine
{
OscFeed::OscFeed (juce::AudioProcessor& owner, std::function<void (const Out&)> read)
    : juce::Thread ("OSC feed"),
      root ("/" + owner.getName().toLowerCase().replaceCharacter (' ', '-') + "/"),
      readings (std::move (read))
{
    for (const auto* p : owner.getParameters())
        if (const auto* ranged = dynamic_cast<const juce::RangedAudioParameter*> (p))
            controls.push_back ({ ranged, juce::OSCAddressPattern (root + "param/" + ranged->getParameterID()), -1.0f });
    if (sender.connect ("127.0.0.1", port))
        startThread (juce::Thread::Priority::low);
}

OscFeed::~OscFeed()
{
    stopThread (1000);
}

void OscFeed::run()
{
    for (int turn = 0; ! threadShouldExit(); turn = (turn + 1) % perSecond)
    {
        send (turn == 0);
        wait (1000 / perSecond);
    }
}

void OscFeed::send (bool everything)
{
    juce::OSCBundle now;
    readings ([&] (const char* name, std::span<const float> values) {
        juce::OSCMessage message { juce::OSCAddressPattern (root + name) };
        for (const auto value : values)
            message.addFloat32 (value);
        now.addElement (message);
    });
    if (now.size() > 0)
        sender.send (now);

    // At most 40 in one packet: a Mac's limit is 9 KB.
    juce::OSCBundle moved;
    const auto post = [&] {
        if (moved.size() > 0)
            sender.send (moved);
        moved = juce::OSCBundle();
    };
    for (auto& control : controls)
    {
        const auto value = control.parameter->getValue();
        if (! everything && std::abs (value - control.sent) < 1.0e-5f)
            continue;
        control.sent = value;
        moved.addElement (juce::OSCMessage (control.address, value));
        if (moved.size() == 40)
            post();
    }
    post();
}
}
