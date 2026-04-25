export class Stylesheet {
    private readonly rules: Rule[] = [];
    private readonly mixins = new Map<string, Mixin>();

    rule(media: string, selector: string, initial?: any, ruleMutator?: (it: Rule, styles: this) => any) {
        let rule = new Rule(this, media, selector, initial);
        if (selector) {
            this.rules.push(rule);
        }
        ruleMutator?.(rule, this);
        return this;
    }

    style(selector: string, initial?: any, ruleMutator?: (it: Rule, styles: this) => any) {
        return this.rule(null, selector, initial, ruleMutator);
    }

    media(mediaQuery?: string, ruleMutator?: (it: Rule, styles: this) => any) {
        return this.rule(mediaQuery, null, null, ruleMutator);
    }

    mixin(name: string, mixinEditor: (targetRule: Rule, targetVars?: any, styles?: Stylesheet) => any) {
        this.mixins.set(name, new Mixin((r, v) => mixinEditor(r, v, this)))
        return this;
    }

    getMixin(name: string): Mixin {
        return this.mixins[name];
    }

    toString() {
        const mediaGroups = Object.groupBy(this.rules, r => r.mediaQuery)

        return Object.entries(mediaGroups)
            .map(([media, rules]) => Stylesheet.printMedia(rules, media))
            .join("\n\n");
    }

    static printMedia(rules: Rule[], media: string): string {
        if (media == "null") return this.printRules(rules, "");
        const content = this.printRules(rules, "    ");
        return `@media ${media} {\n${content}\n\n}`
    }

    static printRules(rules: Rule[], tab: string): string {
        return rules.map(r => r.toString(tab)).join("\n\n");
    }
}

class Rule {
    private readonly styles: StyleProperty[] = [];

    constructor(
        private readonly stylesheet: Stylesheet,
        public readonly mediaQuery: string,
        public readonly selector: string,
        initialStyles?: any
    ) {
        if (initialStyles) {
            Object.entries(initialStyles)
                .forEach(([prop, value]) => this.add(prop, () => value))
        }
    }

    add(name: string, value: (stylesheet: Stylesheet) => any) {
        this.styles.push(new StyleProperty(this.stylesheet, name, value));
        return this;
    }

    include(mixinName: string, variables?: any) {
        let mixin = this.stylesheet.getMixin(mixinName);
        if (!mixin) throw new Error("No mixin found: " + mixinName);
        mixin.applyTo(this, variables);
        return this;
    }

    nested(selector: string, initial?: any, ruleMutator?: (it: Rule, styles: Stylesheet) => any) {
        let nestedSelector: string;
        if (selector.startsWith("&")) {
            nestedSelector = `${this.selector}${selector.substring(1)}`;
        } else {
            nestedSelector = `${this.selector} ${selector}`;
        }

        this.stylesheet.rule(this.mediaQuery, nestedSelector, initial, ruleMutator);
        return this;
    }

    nestedList(selectors: string[], initial?: any, ruleMutator?: (it: Rule, styles: Stylesheet) => any) {
        for (const selector of selectors) {
            this.nested(selector, initial, ruleMutator);
        }
        return this;
    }

    media(mediaQuery?: string, ruleMutator?: (it: Rule, styles: Stylesheet) => any) {
        const nestedMedia = this.mediaQuery ? `(${this.mediaQuery}) and (${mediaQuery})` : mediaQuery;
        const rule = new Rule(this.stylesheet, nestedMedia, this.selector);
        ruleMutator?.(rule, this.stylesheet);
        return this;
    }

    toString(tab = ""): string {
        const content = Array.from(this.styles)
            .map(it => it.toString(tab))
            .join("");

        return `${tab}${this.selector} {\n${content}${tab}}`;
    }

}

class Variable {
    constructor(
        private readonly valueProvider: () => any
    ) {
    }

    get(): any {
        this.valueProvider();
    }
}

class Mixin {
    constructor(
        private readonly ruleMutator: (rule: Rule, variables: any) => void
    ) {
    }

    applyTo(rule: Rule, variables?: any) {
        this.ruleMutator(rule, variables);
    }
}

class StyleProperty {
    constructor(
        private readonly stylesheet: Stylesheet,
        private readonly name: string,
        private readonly value: (stylesheet: Stylesheet) => string
    ) {
    }

    toString(tab = ""): string {
        return `${tab}    ${this.name}: ${this.value(this.stylesheet)};\n`;
    }
}

export class size {
    constructor(
        private readonly value: number,
        private readonly unit: string
    ) {
    }

    multiple(value: number) {
        return new size(this.value * value, this.unit);
    }

    toString() {
        return "" + this.value + this.unit;
    }
}
