import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExternalAIPrompt,
  compileCodedRuleScript,
  extractCodeBlock,
  JSON_BLUEPRINT_TEMPLATE_CODE,
  NEEDLE_SPLIT_TEMPLATE_CODE,
  parseAndApplyCodeToSegment,
} from './codeBlueprint';
import { createInitialProject } from './presets';

describe('Sim Studio Unlimited — AI Code & Blueprint Engine', () => {
  it('extractCodeBlock strips markdown fences surrounded by Persian/English prose', () => {
    const aiReply = `سلام! این کد شبیه‌سازی ایده سوزن کف دایره هست:\n\n\`\`\`js\nexport default { name: "Test", setup() {} };\n\`\`\`\nامیدوارم خوشت بیاد!`;
    const extracted = extractCodeBlock(aiReply);
    assert.equal(extracted.hint, 'js');
    assert.equal(extracted.code, 'export default { name: "Test", setup() {} };');
  });

  it('compiles the Bottom Needle Split x2 JS template cleanly with paramDefs and metadata', () => {
    const res = compileCodedRuleScript(NEEDLE_SPLIT_TEMPLATE_CODE);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.module.id, 'custom-script');
    assert.equal(res.module.name, 'Bottom Needle Split x2');
    assert.equal(res.module.counterLabel, 'BALLS');
    assert.ok(res.module.paramDefs.length >= 4);
    assert.equal(typeof res.module.setup, 'function');
    assert.equal(typeof res.module.onTick, 'function');
    assert.equal(typeof res.module.getCounter, 'function');
    assert.equal(typeof res.module.isFinished, 'function');
    assert.equal(res.meta.arena?.shape, 'circle');
  });

  it('applies both JS Coded Rule and JSON Blueprint onto a Segment cleanly', () => {
    const project = createInitialProject();
    const baseSeg = project.segments[0];

    const jsRes = parseAndApplyCodeToSegment(NEEDLE_SPLIT_TEMPLATE_CODE, baseSeg);
    assert.equal(jsRes.ok, true);
    if (jsRes.ok) {
      assert.equal(jsRes.kind, 'js');
      assert.equal(jsRes.segment.ruleMode, 'coded');
      assert.equal(jsRes.segment.codedRuleId, 'custom-script');
      assert.ok(jsRes.segment.customCode && jsRes.segment.customCode.includes('needleHeight'));
      assert.equal(jsRes.segment.counter.label, 'BALLS');
    }

    const jsonRes = parseAndApplyCodeToSegment(JSON_BLUEPRINT_TEMPLATE_CODE, baseSeg);
    assert.equal(jsonRes.ok, true);
    if (jsonRes.ok) {
      assert.equal(jsonRes.kind, 'json');
      assert.equal(jsonRes.segment.ruleMode, 'builder');
      assert.equal(jsonRes.segment.scene.arena.shape, 'hexagon');
      assert.equal(jsonRes.segment.scene.objects.length, 1);
      assert.equal(jsonRes.segment.ruleBlocks.length, 1);
    }
  });

  it('returns clear errors on malformed syntax or missing setup()', () => {
    const badSyntax = compileCodedRuleScript('export default { setup( { };');
    assert.equal(badSyntax.ok, false);

    const missingSetup = compileCodedRuleScript('export default { name: "No Setup" };');
    assert.equal(missingSetup.ok, false);
    if (!missingSetup.ok) {
      assert.match(missingSetup.error, /setup/i);
    }
  });

  it('buildExternalAIPrompt embeds user idea and API specification for both JS and JSON modes', () => {
    const idea = 'یک توپ بزرگ کف دایره به سوزن بخورد و نصف شود';
    const jsPrompt = buildExternalAIPrompt(idea, 'js');
    assert.ok(jsPrompt.includes(idea));
    assert.ok(jsPrompt.includes('api.setCustomDraw'));
    assert.ok(jsPrompt.includes('export default'));

    const jsonPrompt = buildExternalAIPrompt(idea, 'json');
    assert.ok(jsonPrompt.includes(idea));
    assert.ok(jsonPrompt.includes('"ruleBlocks"'));
  });
});
