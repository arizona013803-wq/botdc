const { EmbedBuilder } = require('discord.js');

function formatDuration(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const totalMinutes = Math.floor(totalSeconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const seconds = totalSeconds % 60;

    if (hours > 0) {
        return `${hours} godz. ${minutes} min ${seconds}s`;
    } else if (minutes > 0) {
        return `${minutes} min ${seconds}s`;
    } else {
        return `${seconds}s`;
    }
}

/**
 * Wysyła log tabletowy na wybrany kanał Discorda.
 * @param {Client} client - Instancja klienta Discorda.
 * @param {string} channelId - ID kanału, na który ma trafić log.
 * @param {string} action - Typ akcji (np. 'wejscie_na_sluzbe', 'zejscie_ze_sluzby', 'przerwa', 'wyrzuc', 'usunczas', 'dodajczas', 'podsumowanie', 'edytujzarobki').
 * @param {object} user - Obiekt użytkownika (np. { id, username }).
 * @param {object} details - Szczegóły akcji (np. moderator, czas, powód).
 */
async function sendTabletLog(client, channelId, action, user, details = {}) {
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel) return;

    let moderatorMention = details.moderator
        ? `<@${details.moderator}>`
        : 'Brak';

    const userMention = `<@${user.id}>${user.username ? ` | ${user.username}` : ''}`;

    let color = 0x2ecc40;
    let emoji = '🟢';
    let title = 'Rozpoczęcie służby';
    let description = `${userMention} rozpoczął służbę o **${new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}**`;

    let extraFields = [];

    if (action === 'zejscie_ze_sluzby' || action === 'wyrzucenie_ze_sluzby') {
        color = 0xe74c3c;
        emoji = '🔴';
        title = action === 'zejscie_ze_sluzby' ? 'Zakończenie służby' : 'Zdjęcie ze służby';
        description =
            action === 'zejscie_ze_sluzby'
                ? `${userMention} zakończył służbę o **${new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}**`
                : `${moderatorMention} zdjął ${userMention} ze służby`;

        if (details.sessionMs) {
            extraFields.push({
                name: 'Czas trwania sesji',
                value: formatDuration(details.sessionMs),
                inline: true
            });
        }
    } else if (action === 'przerwa') {
        color = 0xf1c40f;
        emoji = '🟡';
        title = 'Przerwa';
        description = `${userMention} przeszedł na przerwę o **${new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}**`;

        if (details.sessionMs) {
            extraFields.push({
                name: 'Czas służby przed przerwą',
                value: formatDuration(details.sessionMs),
                inline: true
            });
        }
    }

    const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(`${emoji} ${title}`)
        .setDescription(description)
        .addFields(
            { name: 'Użytkownik', value: userMention, inline: true },
            { name: 'Moderator', value: moderatorMention, inline: true },
            ...extraFields
        )
        .setTimestamp(new Date());

    await channel.send({ embeds: [embed] });
}

module.exports = { formatDuration, sendTabletLog };