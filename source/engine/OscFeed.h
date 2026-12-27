#pragma once

#include <functional>
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_osc/juce_osc.h>
#include <span>
#include <vector>

namespace engine
{
// Tells other programs on this computer what the plugin is doing, as OSC over UDP, 30 times a second, with its window open
// or shut. Made for the worlds (world/README.md), but anything that takes OSC can listen. It only ever sends to this
// computer (127.0.0.1), port 9000, and it doesn't mind if nobody is there.
//
//   /<plugin>/param/<id>  f     a control, 0 to 1 along its travel: when it moves, and all of them once a second
//   /<plugin>/<name>      f...  what the capsule's feed() gives, in one bundle: see the capsule for its names
//
// <plugin> is its name in lower case with hyphens: sine-of-our-times. It has a thread of its own and only reads atomics, so
// the sound never waits for it.
class OscFeed : private juce::Thread
{
public:
    static constexpr int port = 9000;
    static constexpr int perSecond = 30;
    using Out = std::function<void (const char*, std::span<const float>)>;

    // read is called on this class's thread, with somewhere to put the capsule's readings.
    OscFeed (juce::AudioProcessor& owner, std::function<void (const Out&)> read);
    ~OscFeed() override;

private:
    void run() override;
    void send (bool everything);

    struct Control
    {
        const juce::RangedAudioParameter* parameter;
        juce::OSCAddressPattern address;
        float sent;
    };

    juce::OSCSender sender;
    juce::String root;
    std::vector<Control> controls;
    std::function<void (const Out&)> readings;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (OscFeed)
};
}
